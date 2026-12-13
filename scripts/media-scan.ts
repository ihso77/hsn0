/**
 * HSN Media Scanner — `npm run media:scan`
 *
 * Scans %USERPROFILE%\Downloads\hsn (overridable via MEDIA_ROOT) recursively
 * for MP4/MKV/M4V/MOV files, parses season/episode from filenames, probes
 * media metadata with ffprobe, computes SHA-256 hashes (streaming), detects
 * duplicates, and writes a detailed JSON report.
 *
 * Original files are NEVER renamed, moved, or deleted.
 */

import { scanMedia, type ScanReport, type DiscoveredFile } from "@/lib/media/scan";
import { writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const DEFAULT_ROOT = "C:\\Users\\piohi\\Downloads\\hsn";

function getRootPath(): string {
  return process.env.MEDIA_ROOT || DEFAULT_ROOT;
}

function printReport(report: ScanReport) {
  console.log("\n╔════════════════════════════════════════════════════════════════╗");
  console.log("║              HSN MEDIA SCAN REPORT                            ║");
  console.log("╚════════════════════════════════════════════════════════════════╝\n");
  console.log(`Scan root        : ${report.rootPath}`);
  console.log(`Scanned at       : ${report.scannedAt}`);
  console.log(`Total video files: ${report.totalFiles}`);
  console.log(`Recognized       : ${report.recognized}`);
  console.log(`Unrecognized     : ${report.unrecognized}`);
  console.log(`Duplicate groups : ${report.duplicates.length}`);
  console.log(`Seasons found    : ${Object.keys(report.bySeason).length}\n`);

  // Print by season.
  const seasons = Object.keys(report.bySeason)
    .map(Number)
    .sort((a, b) => a - b);
  for (const season of seasons) {
    const eps = report.bySeason[season];
    console.log(`─ Season ${season} (${eps.length} episodes)`);
    for (const ep of eps) {
      const file = report.files.find((f: DiscoveredFile) => f.parsed?.episodeCode === ep.episodeCode);
      const dur = file?.durationSeconds
        ? `${Math.floor(file.durationSeconds / 60)}:${String(Math.floor(file.durationSeconds % 60)).padStart(2, "0")}`
        : "?";
      const size = file?.size ? (file.size / (1024 * 1024)).toFixed(2) + " MB" : "?";
      const res = file?.width && file?.height ? `${file.width}x${file.height}` : "?";
      const vcodec = file?.videoCodec ?? "?";
      const acodec = file?.audioCodec ?? "?";
      console.log(
        `  ${ep.episodeCode.padEnd(8)} | ${ep.originalFilename.padEnd(38)} | ${dur.padEnd(6)} | ${size.padEnd(9)} | ${res.padEnd(11)} | V:${vcodec} A:${acodec}`
      );
    }
    console.log("");
  }

  if (report.unrecognizedFiles.length > 0) {
    console.log("════════════════════════════ UNRECOGNIZED FILES ═════════════════════════════\n");
    for (const f of report.unrecognizedFiles) {
      console.log(`  ? ${f.originalFilename}  (${f.path})`);
    }
    console.log("");
  }

  if (report.duplicates.length > 0) {
    console.log("══════════════════════════════ DUPLICATES (by SHA-256) ═════════════════════════════\n");
    for (const d of report.duplicates) {
      console.log(`  SHA: ${d.sha256}`);
      for (const fp of d.files) {
        console.log(`    - ${fp}`);
      }
    }
    console.log("");
  }

  if (report.recognized === 0) {
    console.log("No recognized episodes found. Check that filenames contain SxxEyy patterns.");
    console.log(`Expected folder: ${report.rootPath}\n`);
  }
}

async function main() {
  const rootPath = getRootPath();
  console.log(`Scanning: ${rootPath}\n`);

  const report = await scanMedia(rootPath);

  // Write JSON report.
  const outDir = join(process.cwd(), "media");
  await mkdir(outDir, { recursive: true });
  const outPath = join(outDir, "scan-report.json");
  await writeFile(outPath, JSON.stringify(report, null, 2), "utf8");

  printReport(report);
  console.log(`Report written to: ${outPath}\n`);
  console.log("To upload to R2, run: npm run media:upload\n");
}

main().catch((err) => {
  console.error("Scan failed:", err);
  process.exit(1);
});
