import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VideoPlayer } from "@/components/player/video-player";

describe("VideoPlayer native fallback", () => {
  it("renders native video controls and the episode poster in initial HTML", () => {
    const markup = renderToStaticMarkup(
      <VideoPlayer
        videoUrl="https://video.example.test/episode.mp4"
        episode={{
          id: "episode-1",
          title: "حلقة الاختبار",
          thumbnail_url: "/poster.jpg",
          episode_number: 1,
        }}
        onProgressUpdate={() => {}}
      />,
    );
    const container = document.createElement("div");
    container.innerHTML = markup;
    const video = container.querySelector("video");

    expect(video?.hasAttribute("controls")).toBe(true);
    expect(video?.getAttribute("poster")).toBe("/poster.jpg");
  });
});
