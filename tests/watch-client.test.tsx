import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { WatchClient } from "@/components/watch-client";

const mocks = vi.hoisted(() => ({
  createBrowserSupabaseClient: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createBrowserSupabaseClient: mocks.createBrowserSupabaseClient,
}));

vi.mock("@/components/player/video-player", () => ({
  VideoPlayer: () => <div data-testid="video-player" />,
}));

const episode = {
  id: "episode-1",
  title: "حلقة الاختبار",
  episode_number: 1,
  duration_seconds: 3600,
  seasons: { season_number: 4 },
};

describe("WatchClient", () => {
  beforeEach(() => {
    mocks.createBrowserSupabaseClient.mockReset();
  });

  it("renders the episode while watch progress is still loading", () => {
    mocks.createBrowserSupabaseClient.mockReturnValue({
      auth: {
        getUser: () => new Promise(() => {}),
      },
    });

    render(
      <WatchClient
        episode={episode}
        videoUrl="https://video.example.test/episode.mp4"
        markers={null}
        r2Configured
      />,
    );

    expect(screen.getByRole("heading", { name: "حلقة الاختبار" })).toBeTruthy();
    expect(screen.getByTestId("video-player")).toBeTruthy();
    expect(screen.queryByText("جاري تحميل الحلقة…")).toBeNull();
  });

  it("shows a progress warning if loading saved progress fails", async () => {
    mocks.createBrowserSupabaseClient.mockReturnValue({
      auth: {
        getUser: () => Promise.reject(new Error("network unavailable")),
      },
    });

    render(
      <WatchClient
        episode={episode}
        videoUrl="https://video.example.test/episode.mp4"
        markers={null}
        r2Configured
      />,
    );

    expect(
      await screen.findByText(
        "تعذر استعادة موضع المشاهدة المحفوظ؛ ستبدأ الحلقة من البداية.",
      ),
    ).toBeTruthy();
    expect(screen.getByTestId("video-player")).toBeTruthy();
  });
});
