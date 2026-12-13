import { readdir, stat } from "fs/promises";
import { join } from "path";
import { parseEpisodeFilename } from "./parse";
import { sha256File } from "./sha";
import { probeMediaFile } from "./ffprobe";
import type { DiscoveredFile, ParsedEpisode } from "./parse";
export type { DiscoveredFile };

export interface ScanReport {
  scannedAt: string;
  rootPath: string;
  totalFiles: number;
  recognized: number;
  unrecognized: number;
  duplicates: Array<{ sha256: string; files: string[] }>;
  episodes: ParsedEpisode[];
  files: DiscoveredFile[];
  unrecognizedFiles: DiscoveredFile[];
  bySeason: Record<number, ParsedEpisode[]>;
}

const SUPPORTED_EXTENSIONS = new Set([".mp4", ".mkv", ".m4v", ".mov"]);

function isSupportedFile(filename: string): boolean {
  const ext = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  return SUPPORTED_EXTENSIONS.has(ext);
}

/**
 * Recursively walk a directory and collect all supported video file paths.
 */
async function walkDir(dir: string): Promise<string[]> {
  let results: string[] = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(await walkDir(fullPath));
    } else if (entry.isFile() && isSupportedFile(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Scan a root directory for video files, parse them, hash, probe metadata,
 * detect duplicates and produce a detailed ScanReport.
 */
export async function scanMedia(rootPath: string): Promise<ScanReport> {
  const files = await walkDir(rootPath);
  const discovered: DiscoveredFile[] = [];

  for (const filePath of files) {
    const originalFilename = filePath.split(/[\\/]/).pop() ?? filePath;
    let size = 0;
    try {
      const s = await stat(filePath);
      size = s.size;
    } catch {
      // stat failed; still record with size 0
    }

    const parsed = parseEpisodeFilename(originalFilename);
    const recognized = !!parsed;

    const file: DiscoveredFile = {
      path: filePath,
      originalFilename,
      parsed: parsed ?? undefined,
      size,
      recognized,
    };

    if (recognized) {
      try {
        const meta = await probeMediaFile(filePath);
        file.durationSeconds = meta.durationSeconds;
        file.width = meta.width;
        file.height = meta.height;
        file.videoCodec = meta.videoCodec;
        file.audioCodec = meta.audioCodec;
      } catch {
        // ffprobe failed; leave media fields undefined
      }
    }

    discovered.push(file);
  }

  // SHA-256 hashing for duplicate detection (only recognized files).
  const shaByFile = new Map<string, string>();
  for (const file of discovered) {
    if (!file.recognized) continue;
    try {
      file.sha256 = await sha256File(file.path);
    } catch {
      // hashing failed; skip duplicate detection for this file
    }
    if (file.sha256) shaByFile.set(file.path, file.sha256);
  }

  // Group by SHA to find duplicates.
  const bySha = new Map<string, string[]>();
  for (const [path, sha] of shaByFile.entries()) {
    if (!bySha.has(sha)) bySha.set(sha, []);
    bySha.get(sha)!.push(path);
  }
  const duplicates = Array.from(bySha.entries())
    .filter(([, paths]) => paths.length > 1)
    .map(([sha256, files]) => ({ sha256, files }));

  // Build episode list and unrecognized list.
  const episodes: ParsedEpisode[] = discovered
    .filter(
      (f): f is DiscoveredFile & { parsed: ParsedEpisode } =>
        f.recognized && !!f.parsed
    )
    .map((f) => f.parsed);

  const unrecognizedFiles = discovered.filter((f) => !f.recognized);

  // Organize by season.
  const bySeason: Record<number, ParsedEpisode[]> = {};
  for (const ep of episodes) {
    if (!bySeason[ep.season]) bySeason[ep.season] = [];
    bySeason[ep.season].push(ep);
  }
  // Sort episodes within each season numerically.
  for (const season of Object.keys(bySeason)) {
    bySeason[Number(season)].sort((a, b) => a.episode - b.episode);
  }

  const report: ScanReport = {
    scannedAt: new Date().toISOString(),
    rootPath,
    totalFiles: discovered.length,
    recognized: episodes.length,
    unrecognized: unrecognizedFiles.length,
    duplicates,
    episodes,
    files: discovered,
    unrecognizedFiles,
    bySeason,
  };

  return report;
}
