import { describe, expect, it } from "vitest";
import { getTvKey, isTvUserAgent } from "@/lib/tv-input";

describe("TV remote key compatibility", () => {
  it("uses modern key names when available", () => {
    expect(getTvKey("ArrowRight", 0)).toBe("ArrowRight");
    expect(getTvKey("Enter", 13)).toBe("Enter");
  });

  it("falls back to legacy key codes", () => {
    expect(getTvKey("Unidentified", 37)).toBe("ArrowLeft");
    expect(getTvKey("", 38)).toBe("ArrowUp");
    expect(getTvKey("", 39)).toBe("ArrowRight");
    expect(getTvKey("", 40)).toBe("ArrowDown");
    expect(getTvKey("", 13)).toBe("Enter");
    expect(getTvKey("", 32)).toBe(" ");
  });

  it("normalizes legacy key names", () => {
    expect(getTvKey("Left", 0)).toBe("ArrowLeft");
    expect(getTvKey("Down", 0)).toBe("ArrowDown");
    expect(getTvKey("Spacebar", 0)).toBe(" ");
  });

  it("preserves unknown keys when no legacy mapping exists", () => {
    expect(getTvKey("MediaPlayPause", 0)).toBe("MediaPlayPause");
    expect(getTvKey("", 999)).toBe("");
  });

  it("recognizes Philips Saphi and ZEASN NetTV browsers", () => {
    expect(isTvUserAgent("Philips Saphi NetTV ZEASN")).toBe(true);
    expect(isTvUserAgent("Mozilla/5.0 Chrome/125.0 Windows")).toBe(false);
  });
});
