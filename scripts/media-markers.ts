/**
 * HSN Marker Detection — `npm run media:markers`
 *
 * Analyzes local FROM episode files using ffmpeg/ffprobe to suggest intro
 * and recap timestamp ranges. Writes per-episode JSON markers to:
 *   media/markers/from/s04e03.json
 *
 * This is a heuristic, best-effort detector. Results include confidence
 * scores and a needsReview flag. They are NOT guaranteed to be accurate.
 * You may correct timestamps by editing the JSON files directly.
 */

import { detectMarkers, toMarkerJSON } from "@/lib/media/markers";
import { scanMedia, type DiscoveredFile } from "@/lib/media/scan";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";

const MARKERS_DIR = join(process.cwd(), "media", "markers", "from");

async function main() {
  // Reuse scan report to get episode list with local file paths.
  const report = await scanMedia("C:\\Users\\piohi\\Downloads\\hsn");

  const episodes = report.files
    .filter((f: DiscoveredFile) => f.recognized && f.parsed)
    .map((f: DiscoveredFile) => ({
      ...f.parsed!,
      originalFilename: f.path, // full path for ffmpeg
    }));

  if (episodes.length === 0) {
    console.log("No recognized episodes found. Run `npm run media:scan` first.");
    process.exit(0);
  }

  console.log(`Detecting markers for ${episodes.length} episode(s)...\n`);

  const results = await detectMarkers(episodes as any);

  await mkdir(MARKERS_DIR, { recursive: true });

  for (const s of results) {
    const json = toMarkerJSON(s);
    const outPath = join(MARKERS_DIR, `${s.episode.toLowerCase()}.json`);
    await writeFile(outPath, JSON.stringify(json, null, 2), "utf8");

    const i = json.intro;
    const r = json.recap;
    console.log(
      `${s.episode}: intro=${i.start}s–${i.end}s (conf ${(i.confidence * 100).toFixed(0)}%, ${i.confidence < 0.7 ? "REVIEW" : "ok"}) | ` +
      `recap=${r.start}s–${r.end}s (conf ${(r.confidence * 100).toFixed(0)}%, REVIEW)`
    );
  }

  console.log(`\nMarker JSON written to: ${MARKERS_DIR}`);
  console.log("Edit these JSON files to correct timestamps. They are consumed by the video player.\n");
}

main().catch((err) => {
  console.error("Marker detection failed:", err);
  process.exit(1);
});
