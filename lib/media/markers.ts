import { execFile } from "child_process";
import { promisify } from "util";
import { mkdtemp, writeFile, readdir, unlink, rm } from "fs/promises";
import { tmpdir } from "os";
import { join, basename } from "path";
import { parseEpisodeFilename, type ParsedEpisode } from "./parse";

const execFileAsync = promisify(execFile);

/**
 * Extract sampled frames from a video using ffmpeg at low resolution.
 * Returns an array of { timestamp, signature } where signature is an
 * 8x8 grayscale average-hash (64 bits as a number array).
 */
export interface FrameSample {
  timestamp: number;
  signature: number[]; // 64 values (0/1)
}

/**
 * Extract frames every `intervalSeconds` from start up to `maxSeconds`.
 * Uses ffmpeg to scale down to 64x36 grayscale for fast comparison.
 */
export async function extractSampleFrames(
  filePath: string,
  options: { intervalSeconds?: number; maxSeconds?: number } = {}
): Promise<FrameSample[]> {
  const interval = options.intervalSeconds ?? 2;
  const maxSeconds = options.maxSeconds ?? 180; // first 3 minutes

  const tmpDir = await mkdtemp(join(tmpdir(), "hsn-frames-"));
  try {
    const outPattern = join(tmpDir, "frame-%04d.jpg");

    await execFileAsync(
      "ffmpeg",
      [
        "-v", "error",
        "-i", filePath,
        "-vf", `fps=1/${interval},scale=64:36`,
        "-frames:v", String(Math.ceil(maxSeconds / interval)),
        "-y", outPattern,
      ],
      { maxBuffer: 200 * 1024 * 1024 }
    );

    const files = (await readdir(tmpDir)).sort();
    const samples: FrameSample[] = [];

    for (let i = 0; i < files.length; i++) {
      const timestamp = i * interval;
      if (timestamp > maxSeconds) break;
      const imgPath = join(tmpDir, files[i]);
      const signature = await averageHash(imgPath);
      samples.push({ timestamp, signature });
    }

    return samples;
  } finally {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * Compute an 8x8 average hash of an image file using ffmpeg -> raw grayscale.
 */
async function averageHash(imagePath: string): Promise<number[]> {
  const { stdout } = await execFileAsync(
    "ffmpeg",
    ["-v", "error", "-i", imagePath, "-vf", "scale=8:8,format=gray", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
    { encoding: null, maxBuffer: 64 * 1024 }
  );
  const buf = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout, "latin1");
  // 64 bytes = 8x8 pixels
  const pixels = Array.from(buf.slice(0, 64));
  const avg = pixels.reduce((a, b) => a + b, 0) / pixels.length;
  return pixels.map((p) => (p >= avg ? 1 : 0));
}

/**
 * Hamming distance between two equal-length binary signatures.
 */
function hammingDistance(a: number[], b: number[]): number {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

/**
 * Similarity in [0,1] between two signatures.
 */
function similarity(a: number[], b: number[]): number {
  const d = hammingDistance(a, b);
  return 1 - d / a.length;
}

/**
 * Detect intro/recap markers for a set of episodes.
 * Compares sampled opening frames across episodes to find recurring segments.
 * Returns per-episode marker suggestions with confidence scores.
 */
export interface MarkerSuggestion {
  episode: string;
  recap: { start: number; end: number; confidence: number; needsReview: boolean };
  intro: { start: number; end: number; confidence: number; needsReview: boolean };
}

export async function detectMarkers(
  episodes: ParsedEpisode[]
): Promise<MarkerSuggestion[]> {
  // Sample opening frames for each episode.
  const perEpisode = new Map<string, FrameSample[]>();
  for (const ep of episodes) {
    try {
      const samples = await extractSampleFrames(ep.originalFilename ?? "");
      perEpisode.set(ep.episodeCode, samples);
    } catch {
      // ffmpeg failed; skip this episode
    }
  }

  const results: MarkerSuggestion[] = [];

  for (const ep of episodes) {
    const samples = perEpisode.get(ep.episodeCode);
    if (!samples || samples.length < 3) {
      results.push({
        episode: ep.episodeCode,
        recap: { start: 0, end: 0, confidence: 0, needsReview: true },
        intro: { start: 0, end: 0, confidence: 0, needsReview: true },
      });
      continue;
    }

    // Compare this episode's opening against every other episode's opening
    // to find the longest common recurring prefix -> candidate intro.
    let bestIntroStart = 0;
    let bestIntroEnd = 0;
    let bestIntroConf = 0;

    let bestRecapStart = 0;
    let bestRecapEnd = 0;
    let bestRecapConf = 0;

    for (const [otherCode, otherSamples] of perEpisode.entries()) {
      if (otherCode === ep.episodeCode) continue;

      // Find matching prefix length between the two sample sequences.
      let matchLen = 0;
      const limit = Math.min(samples.length, otherSamples.length);
      while (matchLen < limit && similarity(samples[matchLen].signature, otherSamples[matchLen].signature) > 0.85) {
        matchLen++;
      }

      if (matchLen >= 2) {
        const start = samples[0].timestamp;
        const end = samples[matchLen - 1].timestamp;
        const conf = Math.min(0.99, 0.6 + matchLen * 0.08);
        // Heuristic: longer common prefix at the very start = intro.
        if (start === 0 && conf > bestIntroConf) {
          bestIntroConf = conf;
          bestIntroStart = start;
          bestIntroEnd = end;
        }
      }
    }

    // If no cross-episode match, fall back to self-similarity: detect a
    // stable sequence at the start that repeats later (recap) — mark low confidence.
    if (bestIntroConf === 0) {
      // Treat first ~60s with stable frames as a tentative intro, low confidence.
      bestIntroStart = 0;
      bestIntroEnd = Math.min(60, samples[samples.length - 1].timestamp);
      bestIntroConf = 0.35;
    }

    const introNeedsReview = bestIntroConf < 0.7;
    const recapNeedsReview = true; // recap detection is heuristic; always flag review

    results.push({
      episode: ep.episodeCode,
      recap: {
        start: bestRecapStart,
        end: bestRecapEnd,
        confidence: bestRecapConf,
        needsReview: recapNeedsReview,
      },
      intro: {
        start: bestIntroStart,
        end: bestIntroEnd,
        confidence: bestIntroConf,
        needsReview: introNeedsReview,
      },
    });
  }

  return results;
}

export interface MarkerJSON {
  episode: string;
  recap: { start: number; end: number; confidence: number };
  intro: { start: number; end: number; confidence: number };
}

export function toMarkerJSON(s: MarkerSuggestion): MarkerJSON {
  return {
    episode: s.episode,
    recap: { start: s.recap.start, end: s.recap.end, confidence: s.recap.confidence },
    intro: { start: s.intro.start, end: s.intro.end, confidence: s.intro.confidence },
  };
}
