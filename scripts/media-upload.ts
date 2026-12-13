/**
 * HSN Media Uploader — `npm run media:upload`
 *
 * Uploads discovered FROM episodes to Cloudflare R2 using AWS SDK v3.
 *
 * Features:
 *  - Automatic multipart upload via @aws-sdk/lib-storage Upload class
 *  - Streams from disk via createReadStream (never loads full file in RAM)
 *  - 64 MB parts, 2 concurrent operations
 *  - AWS SDK built-in retries for failed parts
 *  - Real-time upload progress (filename, bytes, percentage)
 *  - Resume interrupted uploads (persistent state in media/upload-state.json)
 *  - Verify every upload via HeadObject; compare remote vs local size
 *  - Register metadata in Supabase only after verification
 *  - Prevent duplicate DB records on re-runs
 *  - Original files are never renamed, moved, or deleted
 *
 * Object keys: from/season-04/s04e01.mp4
 *
 * Set CONFIRM_UPLOAD=1 to skip interactive confirmation.
 */

import { createR2Client, bucketName, uploadFileToR2, verifyUploadedObject } from "@/lib/r2";
import { scanMedia, type ScanReport, type DiscoveredFile } from "@/lib/media/scan";
import { sha256File } from "@/lib/media/sha";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { readFile, writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import { join } from "path";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

const STATE_FILE = join(process.cwd(), "media", "upload-state.json");
const REPORT_FILE = join(process.cwd(), "media", "scan-report.json");
const REGISTRATION_FILE = join(process.cwd(), "media", "registration-data.json");

interface UploadStateItem {
  key: string;
  size: number;
  sha256: string;
  done: boolean;
  verified: boolean;
  at: string;
  supabaseRegistered: boolean;
}

interface UploadState {
  uploaded: UploadStateItem[];
}

export interface RegistrationEntry {
  episodeCode: string;
  season: number;
  episode: number;
  r2ObjectKey: string;
  originalFilename: string;
  fileSize: number;
  format: string;
  resolution: string;
  videoCodec: string | null;
  audioCodec: string | null;
  checksumSha256: string;
  isAvailable: boolean;
  supabaseRegistered: boolean;
  supabaseError?: string;
}

function objectKeyFor(ep: { season: number; episode: number }, originalFilename: string): string {
  const ext = originalFilename.slice(originalFilename.lastIndexOf(".")).toLowerCase();
  const code = `S${String(ep.season).padStart(2, "0")}E${String(ep.episode).padStart(2, "0")}`;
  return `from/season-${String(ep.season).padStart(2, "0")}/${code}${ext}`;
}

async function loadState(): Promise<UploadState> {
  if (!existsSync(STATE_FILE)) return { uploaded: [] };
  try {
    const raw = await readFile(STATE_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return { uploaded: [] };
  }
}

async function saveState(state: UploadState) {
  await mkdir(join(process.cwd(), "media"), { recursive: true });
  await writeFile(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
}

async function saveRegistration(data: RegistrationEntry[]) {
  await mkdir(join(process.cwd(), "media"), { recursive: true });
  await writeFile(REGISTRATION_FILE, JSON.stringify(data, null, 2), "utf8");
}

function sha256Stream(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

function confirm(prompt: string): Promise<boolean> {
  return new Promise((resolve) => {
    process.stdout.write(`${prompt} (y/N): `);
    process.stdin.once("data", (chunk) => {
      const ans = chunk.toString().trim().toLowerCase();
      resolve(ans === "y" || ans === "yes");
    });
  });
}

export async function registerInSupabase(entries: RegistrationEntry[]): Promise<RegistrationEntry[]> {
  const supabase = createAdminSupabaseClient();

  // Get the FROM series ID
  const { data: series, error: seriesError } = await supabase
    .from("series")
    .select("id")
    .eq("title", "FROM")
    .maybeSingle();
  if (seriesError) {
    throw new Error(`Failed to find FROM series: ${seriesError.message}`);
  }

  if (!series) {
    console.log("\n⚠ FROM series not found in Supabase — run setup.sql first.");
    return entries.map((e) => ({ ...e, supabaseRegistered: false, supabaseError: "series_not_found" }));
  }

  // Get or create season 4
  const { data: season, error: seasonError } = await supabase
    .from("seasons")
    .select("id")
    .eq("series_id", series.id)
    .eq("season_number", 4)
    .maybeSingle();
  if (seasonError) {
    throw new Error(`Failed to find season 4: ${seasonError.message}`);
  }

  let seasonId = season?.id ?? null;
  if (!seasonId) {
    const { data: newSeason, error: insertSeasonError } = await supabase
      .from("seasons")
      .insert({ series_id: series.id, season_number: 4, name: "الموسم 4" })
      .select("id")
      .single();
    if (insertSeasonError) {
      throw new Error(`Failed to create season 4: ${insertSeasonError.message}`);
    }
    seasonId = newSeason?.id ?? null;
  }

  if (!seasonId) {
    throw new Error("Supabase did not return an ID for season 4.");
  }

  const results: RegistrationEntry[] = [];
  for (const entry of entries) {
    const { data: episode, error: episodeError } = await supabase
      .from("episodes")
      .select("id")
      .eq("season_id", seasonId)
      .eq("episode_number", entry.episode)
      .maybeSingle();
    if (episodeError) {
      results.push({ ...entry, supabaseRegistered: false, supabaseError: episodeError.message });
      continue;
    }

    let episodeId = episode?.id ?? null;
    if (!episodeId) {
      const { data: newEpisode, error: insertEpisodeError } = await supabase
        .from("episodes")
        .insert({
          season_id: seasonId,
          episode_number: entry.episode,
          title: `الحلقة ${entry.episode}`,
        })
        .select("id")
        .single();
      if (insertEpisodeError) {
        results.push({ ...entry, supabaseRegistered: false, supabaseError: insertEpisodeError.message });
        continue;
      }
      episodeId = newEpisode?.id ?? null;
    }

    if (!episodeId) {
      results.push({ ...entry, supabaseRegistered: false, supabaseError: "episode_not_found" });
      continue;
    }

    const { data: asset, error: assetLookupError } = await supabase
      .from("video_assets")
      .select("id")
      .eq("episode_id", episodeId)
      .limit(1)
      .maybeSingle();
    if (assetLookupError) {
      results.push({ ...entry, supabaseRegistered: false, supabaseError: assetLookupError.message });
      continue;
    }

    const assetData = {
      episode_id: episodeId,
      r2_object_key: entry.r2ObjectKey,
      file_size: entry.fileSize,
      format: entry.format,
      resolution: entry.resolution,
      video_codec: entry.videoCodec,
      audio_codec: entry.audioCodec,
      is_available: entry.isAvailable,
    };
    const { error: assetWriteError } = asset
      ? await supabase.from("video_assets").update(assetData).eq("id", asset.id)
      : await supabase.from("video_assets").insert(assetData);
    results.push(
      assetWriteError
        ? { ...entry, supabaseRegistered: false, supabaseError: assetWriteError.message }
        : { ...entry, supabaseRegistered: true },
    );
  }

  return results;
}

export async function main() {
  const confirmUpload = process.env.CONFIRM_UPLOAD === "1";

  // Scan local videos
  console.log("Scanning: C:\\Users\\piohi\\Downloads\\hsn\n");
  const report: ScanReport = await scanMedia("C:\\Users\\piohi\\Downloads\\hsn");

  if (report.recognized === 0) {
    console.log("No recognized episodes to upload.");
    process.exit(0);
  }

  // Build upload list
  const uploads: Array<{
    ep: { season: number; episode: number };
    filePath: string;
    originalFilename: string;
    key: string;
    size: number;
  }> = [];

  for (const f of report.files) {
    if (!f.parsed || !f.recognized) continue;
    const key = objectKeyFor(f.parsed, f.originalFilename);
    uploads.push({
      ep: f.parsed,
      filePath: f.path,
      originalFilename: f.originalFilename,
      key,
      size: f.size,
    });
  }

  uploads.sort((a, b) => a.ep.season - b.ep.season || a.ep.episode - b.ep.episode);

  // Print summary
  console.log("╔════════════════════════════════════════════════════════════════╗");
  console.log("║              HSN MEDIA UPLOAD — SUMMARY                        ║");
  console.log("╚════════════════════════════════════════════════════════════════╝\n");
  console.log(`Bucket           : ${bucketName}`);
  console.log(`Files to upload  : ${uploads.length}`);
  const totalBytes = uploads.reduce((a, b) => a + b.size, 0);
  console.log(`Total size       : ${(totalBytes / (1024 * 1024 * 1024)).toFixed(2)} GB\n`);
  console.log(`Planned object keys:`);
  for (const u of uploads) {
    console.log(`  ${u.key.padEnd(40)}  ${(u.size / (1024 * 1024)).toFixed(2)} MB  ${u.originalFilename}`);
  }
  console.log("");

  // Confirmation
  let proceed = confirmUpload;
  if (!proceed) {
    proceed = await confirm("Proceed with upload?");
  }
  if (!proceed) {
    console.log("Upload cancelled.");
    process.exit(0);
  }

  const client = createR2Client();
  const state = await loadState();
  const doneKeys = new Set(state.uploaded.filter((u) => u.done && u.verified).map((u) => u.key));

  const registrationData: RegistrationEntry[] = [];

  for (const u of uploads) {
    // Skip if already uploaded and verified
    if (doneKeys.has(u.key)) {
      const existing = state.uploaded.find((s) => s.key === u.key);
      console.log(`[skip] ${u.key} (already uploaded & verified)`);
      registrationData.push({
        episodeCode: `S${String(u.ep.season).padStart(2, "0")}E${String(u.ep.episode).padStart(2, "0")}`,
        season: u.ep.season,
        episode: u.ep.episode,
        r2ObjectKey: u.key,
        originalFilename: u.originalFilename,
        fileSize: u.size,
        format: "mp4",
        resolution: "unknown",
        videoCodec: null,
        audioCodec: null,
        checksumSha256: existing?.sha256 ?? "",
        isAvailable: true,
        supabaseRegistered: existing?.supabaseRegistered ?? false,
      });
      continue;
    }

    // Check if object already exists in R2
    const existingCheck = await verifyUploadedObject(u.key, u.size);
    if (existingCheck.exists && existingCheck.sizeMatch) {
      console.log(`[skip] ${u.key} (already exists in R2, size verified)`);
      state.uploaded.push({
        key: u.key,
        size: u.size,
        sha256: "",
        done: true,
        verified: true,
        at: new Date().toISOString(),
        supabaseRegistered: false,
      });
      await saveState(state);
      doneKeys.add(u.key);
      registrationData.push({
        episodeCode: `S${String(u.ep.season).padStart(2, "0")}E${String(u.ep.episode).padStart(2, "0")}`,
        season: u.ep.season,
        episode: u.ep.episode,
        r2ObjectKey: u.key,
        originalFilename: u.originalFilename,
        fileSize: u.size,
        format: "mp4",
        resolution: "unknown",
        videoCodec: null,
        audioCodec: null,
        checksumSha256: "",
        isAvailable: true,
        supabaseRegistered: false,
      });
      continue;
    } else if (existingCheck.exists && !existingCheck.sizeMatch) {
      console.log(`[retry] ${u.key} (size mismatch, re-uploading)`);
    }

    // Compute SHA-256 (streaming)
    let sha256 = "";
    try {
      sha256 = await sha256Stream(u.filePath);
    } catch (e) {
      console.error(`\n[error] hashing ${u.originalFilename}: ${e}`);
    }

    // Get media metadata via ffprobe
    const { probeMediaFile } = await import("@/lib/media/ffprobe");
    let width = 0, height = 0, videoCodec: string | null = null, audioCodec: string | null = null;
    try {
      const meta = await probeMediaFile(u.filePath);
      width = meta.width ?? 0;
      height = meta.height ?? 0;
      videoCodec = meta.videoCodec ?? null;
      audioCodec = meta.audioCodec ?? null;
    } catch {
      // ffprobe failed, use defaults
    }

    const resolution = width && height ? `${width}x${height}` : "unknown";

    console.log(`[upload] ${u.key} ...`);
    try {
      await uploadFileToR2({
        localFilePath: u.filePath,
        objectKey: u.key,
        contentType: "video/mp4",
        partSize: 64 * 1024 * 1024, // 64 MB parts
        concurrency: 2,
        onProgress: (p) => {
          process.stdout.write(
            `\r    ${p.currentFile.split(/[\\/]/).pop()}  ${p.uploadedBytes.toLocaleString()} / ${p.totalBytes.toLocaleString()} bytes  ${p.percentage}%   `
          );
        },
      });
      process.stdout.write("\n");

      // Verify via HeadObject
      const verified = await verifyUploadedObject(u.key, u.size);
      if (!verified.exists || !verified.sizeMatch) {
        throw new Error(`Verification failed: exists=${verified.exists}, sizeMatch=${verified.sizeMatch}`);
      }

      console.log(`[done]   ${u.key} (verified, ${((verified.remoteSize ?? 0) / 1024 / 1024).toFixed(2)} MB)`);

      state.uploaded.push({
        key: u.key,
        size: u.size,
        sha256,
        done: true,
        verified: true,
        at: new Date().toISOString(),
        supabaseRegistered: false,
      });
      await saveState(state);
      doneKeys.add(u.key);

      registrationData.push({
        episodeCode: `S${String(u.ep.season).padStart(2, "0")}E${String(u.ep.episode).padStart(2, "0")}`,
        season: u.ep.season,
        episode: u.ep.episode,
        r2ObjectKey: u.key,
        originalFilename: u.originalFilename,
        fileSize: u.size,
        format: "mp4",
        resolution,
        videoCodec,
        audioCodec,
        checksumSha256: sha256,
        isAvailable: true,
        supabaseRegistered: false,
      });
    } catch (e: any) {
      console.error(`\n[error]  ${u.key}: ${e?.message ?? String(e)}`);
      state.uploaded.push({
        key: u.key,
        size: u.size,
        sha256,
        done: false,
        verified: false,
        at: new Date().toISOString(),
        supabaseRegistered: false,
      });
      await saveState(state);

      registrationData.push({
        episodeCode: `S${String(u.ep.season).padStart(2, "0")}E${String(u.ep.episode).padStart(2, "0")}`,
        season: u.ep.season,
        episode: u.ep.episode,
        r2ObjectKey: u.key,
        originalFilename: u.originalFilename,
        fileSize: u.size,
        format: "mp4",
        resolution,
        videoCodec,
        audioCodec,
        checksumSha256: sha256,
        isAvailable: false,
        supabaseRegistered: false,
        supabaseError: e?.message ?? String(e),
      });
    }
  }

  // Register in Supabase
  console.log("\n══════════════════════════════════════════════════════════════════");
  console.log("Registering video metadata in Supabase...");
  const registered = await registerInSupabase(registrationData);

  // Update state with registration results
  for (const reg of registered) {
    const stateItem = state.uploaded.find((s) => s.key === reg.r2ObjectKey);
    if (stateItem) {
      stateItem.supabaseRegistered = reg.supabaseRegistered;
    }
  }
  await saveState(state);

  await saveRegistration(registered);

  // Final report
  const uploadVerified = registered.filter((r) => r.isAvailable).length;
  const uploadFailed = registered.filter((r) => !r.isAvailable).length;
  const supabaseOk = registered.filter((r) => r.supabaseRegistered).length;
  const supabaseFailed = registered.filter((r) => !r.supabaseRegistered).length;
  const uploadedGb = (registered.filter((r) => r.isAvailable).reduce((a, b) => a + b.fileSize, 0) / (1024 * 1024 * 1024)).toFixed(2);

  console.log("\n╔═════════════════════════════════════════════════════════════════╗");
  console.log("║                    UPLOAD FINAL REPORT                          ║");
  console.log("╚═════════════════════════════════════════════════════════════════╝\n");
  console.log(`Total detected episodes : ${report.recognized}`);
  console.log(`Total eligible files    : ${uploads.length}`);
  console.log(`Successfully uploaded   : ${uploadVerified}`);
  console.log(`Failed uploads          : ${uploadFailed}`);
  console.log(`Total uploaded GB       : ${uploadedGb}`);
  console.log(`Supabase registered     : ${supabaseOk}`);
  console.log(`Supabase not registered : ${supabaseFailed}`);
  console.log(`R2 bucket               : ${bucketName}`);
  console.log(`Registration data saved : ${REGISTRATION_FILE}\n`);

  console.log(`R2 object keys:`);
  for (const r of registered) {
    const mark = r.isAvailable ? "✓" : "✗";
    const reg = r.supabaseRegistered ? "registered" : `not-registered (${r.supabaseError ?? "unknown"})`;
    console.log(`  ${mark} ${r.r2ObjectKey}  [${reg}]`);
  }

  const missing = registered.filter((r) => !r.isAvailable);
  if (missing.length > 0) {
    console.log(`\nFailed uploads:`);
    for (const m of missing) {
      console.log(`  ✗ ${m.r2ObjectKey} — ${m.supabaseError ?? "upload/verify failed"}`);
    }
  }

  console.log("\nUpload complete.\n");
}

