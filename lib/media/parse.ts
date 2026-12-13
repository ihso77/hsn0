export interface ParsedEpisode {
  series: string;
  season: number;
  episode: number;
  episodeCode: string; // e.g. S04E03
  originalFilename: string;
}

export interface DiscoveredFile {
  path: string;
  originalFilename: string;
  parsed?: ParsedEpisode;
  size: number;
  durationSeconds?: number;
  width?: number;
  height?: number;
  videoCodec?: string;
  audioCodec?: string;
  sha256?: string;
  recognized: boolean;
}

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

/**
 * Robust case-insensitive regex to parse season & episode identifiers.
 * Matches forms like:
 *   s04e3, S04E03, S04 E03, S04-E03, s04_e03
 *   From.S04E03, from_s04_e03, FROM.S04E10
 *   S04E3 (single digit episode)
 */
const SEASON_EPISODE_REGEX =
  /(?:^|[._\-\s\[\](){}])s(\d{1,2})[\s._\-]*e(\d{1,3})(?:[^\d]|$)/i;

/**
 * Strip common series/quality noise tokens from the start of a filename
 * so we can reliably extract the series identifier.
 */
const NOISE_TOKENS = [
  "from",
  "s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "s9",
  "720p", "1080p", "2160p", "4k", "hdr", "web-dl", "webrip",
  "bluray", "x264", "x265", "hevc", "hdrip", "dvdrip",
];

/**
 * Parse a filename into series / season / episode.
 * Returns null when no season/episode pattern is found.
 */
export function parseEpisodeFilename(filename: string): ParsedEpisode | null {
  const name = filename.replace(/\.[^/.]+$/, ""); // strip extension
  const match = name.match(SEASON_EPISODE_REGEX);
  if (!match) return null;

  const season = parseInt(match[1], 10);
  const episode = parseInt(match[2], 10);

  // Derive a series token: take text before the season-episode match.
  const matchIndex = match.index ?? 0;
  let seriesPart = name.slice(0, matchIndex);
  // Remove trailing separators and noise.
  seriesPart = seriesPart.replace(/[._\-\s]+$/, "");
  const series = seriesPart.length > 0 ? seriesPart.trim() : "FROM";

  return {
    series,
    season,
    episode,
    episodeCode: `S${String(season).padStart(2, "0")}E${String(episode).padStart(2, "0")}`,
    originalFilename: filename,
  };
}

/**
 * Normalize an episode code like S04E3 -> S04E03.
 */
export function normalizeEpisodeCode(season: number, episode: number): string {
  return `S${String(season).padStart(2, "0")}E${String(episode).padStart(2, "0")}`;
}
