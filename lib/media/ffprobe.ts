import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export interface MediaMetadata {
  durationSeconds: number;
  width?: number;
  height?: number;
  videoCodec?: string;
  audioCodec?: string;
}

/**
 * Probe a media file with ffprobe and extract duration, resolution and codecs.
 */
export async function probeMediaFile(filePath: string): Promise<MediaMetadata> {
  const { stdout } = await execFileAsync(
    "ffprobe",
    [
      "-v", "error",
      "-select_streams", "v:0,a:0",
      "-show_entries",
      "stream=codec_name,width,height,duration",
      "-show_entries",
      "format=duration",
      "-of", "json",
      filePath,
    ],
    { maxBuffer: 50 * 1024 * 1024 } // 50 MB buffer for output
  );

  const data = JSON.parse(stdout);

  const streams: Array<{
    codec_name?: string;
    width?: number;
    height?: number;
    duration?: string;
    codec_type?: string;
  }> = data.streams ?? [];

  const formatDuration = data.format?.duration
    ? parseFloat(data.format.duration)
    : undefined;

  const videoStream = streams.find((s) => s.codec_type === "video") || streams[0];
  const audioStream = streams.find((s) => s.codec_type === "audio");

  const duration =
    videoStream?.duration
      ? parseFloat(videoStream.duration)
      : formatDuration ?? 0;

  return {
    durationSeconds: isFinite(duration) ? duration : 0,
    width: videoStream?.width,
    height: videoStream?.height,
    videoCodec: videoStream?.codec_name,
    audioCodec: audioStream?.codec_name,
  };
}
