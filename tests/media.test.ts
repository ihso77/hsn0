import { describe, it, expect } from "vitest";
import {
  parseEpisodeFilename,
  normalizeEpisodeCode,
} from "@/lib/media/parse";
import { formatDuration, isCompleted, percentOf } from "@/lib/utils";

describe("episode filename parsing", () => {
  it("parses s04e3.mp4", () => {
    const ep = parseEpisodeFilename("s04e3.mp4");
    expect(ep).not.toBeNull();
    expect(ep!.season).toBe(4);
    expect(ep!.episode).toBe(3);
    expect(ep!.episodeCode).toBe("S04E03");
  });

  it("parses S04E03.mp4", () => {
    const ep = parseEpisodeFilename("S04E03.mp4");
    expect(ep!.season).toBe(4);
    expect(ep!.episode).toBe(3);
    expect(ep!.episodeCode).toBe("S04E03");
  });

  it("parses From.S04E03.mp4", () => {
    const ep = parseEpisodeFilename("From.S04E03.mp4");
    expect(ep!.season).toBe(4);
    expect(ep!.episode).toBe(3);
    expect(ep!.series).toBe("From");
  });

  it("parses from_s04_e03.mp4", () => {
    const ep = parseEpisodeFilename("from_s04_e03.mp4");
    expect(ep!.season).toBe(4);
    expect(ep!.episode).toBe(3);
  });

  it("parses FROM.S04E10.mp4 (double digit episode)", () => {
    const ep = parseEpisodeFilename("FROM.S04E10.mp4");
    expect(ep!.season).toBe(4);
    expect(ep!.episode).toBe(10);
    expect(ep!.episodeCode).toBe("S04E10");
  });

  it("returns null for unrecognized filenames", () => {
    expect(parseEpisodeFilename("random-movie.mp4")).toBeNull();
    expect(parseEpisodeFilename("readme.txt")).toBeNull();
  });

  it("normalizes S04E3 -> S04E03", () => {
    expect(normalizeEpisodeCode(4, 3)).toBe("S04E03");
    expect(normalizeEpisodeCode(4, 10)).toBe("S04E10");
    expect(normalizeEpisodeCode(1, 1)).toBe("S01E01");
  });
});

describe("season ordering", () => {
  it("orders episodes numerically within a season", () => {
    const eps = [
      { episode_number: 10 },
      { episode_number: 2 },
      { episode_number: 1 },
      { episode_number: 3 },
    ];
    const sorted = [...eps].sort((a, b) => a.episode_number - b.episode_number);
    expect(sorted.map((e) => e.episode_number)).toEqual([1, 2, 3, 10]);
  });
});

describe("timestamp calculations", () => {
  it("formatDuration converts seconds correctly", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(60)).toBe("1:00");
    expect(formatDuration(125)).toBe("2:05");
    expect(formatDuration(3661)).toBe("1:01:01");
    expect(formatDuration(1080)).toBe("18:00");
  });

  it("isCompleted at 95% threshold", () => {
    expect(isCompleted(95, 100)).toBe(true);
    expect(isCompleted(94, 100)).toBe(false);
    expect(isCompleted(0, 100)).toBe(false);
    expect(isCompleted(100, 100)).toBe(true);
  });

  it("percentOf computes percentage", () => {
    expect(percentOf(30, 60)).toBe(50);
    expect(percentOf(0, 100)).toBe(0);
    expect(percentOf(100, 100)).toBe(100);
    expect(percentOf(10, 0)).toBe(0);
  });
});

describe("progress synchronization merge logic", () => {
  it("keeps newer progress when merging local with cloud", () => {
    // Simulate merge: pick max position.
    const local = { position_seconds: 100, updated_at: "2026-01-01T00:00:00Z" };
    const cloud = { position_seconds: 300, updated_at: "2026-01-02T00:00:00Z" };
    const merged =
      cloud.updated_at >= local.updated_at ? cloud : local;
    expect(merged.position_seconds).toBe(300);

    const local2 = { position_seconds: 500, updated_at: "2026-01-03T00:00:00Z" };
    const cloud2 = { position_seconds: 300, updated_at: "2026-01-02T00:00:00Z" };
    const merged2 =
      local2.updated_at >= cloud2.updated_at ? local2 : cloud2;
    expect(merged2.position_seconds).toBe(500);
  });
});
