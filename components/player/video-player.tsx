"use client";

import {
  useEffect,
  useRef,
  useState,
  useCallback,
  useSyncExternalStore,
} from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  SkipBack,
  SkipForward,
  FastForward,
  Rewind,
  RotateCcw,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatDuration, isCompleted } from "@/lib/utils";
import { getTvKey, isTvUserAgent } from "@/lib/tv-input";

interface VideoPlayerProps {
  videoUrl: string;
  episode: {
    id: string;
    title?: string | null;
    thumbnail_url?: string | null;
    duration_seconds?: number | null;
    episode_number: number;
  };
  markers?: {
    recap_start_seconds?: number | null;
    recap_end_seconds?: number | null;
    intro_start_seconds?: number | null;
    intro_end_seconds?: number | null;
    detection_confidence?: number | null;
    is_verified?: boolean;
  };
  savedPositionSeconds?: number;
  resumePositionReady?: boolean;
  durationSeconds?: number;
  onProgressUpdate: (position: number, duration: number, completed: boolean) => void;
  onNext?: () => void;
  onPrevious?: () => void;
}

const SAVE_INTERVAL_MS = 10_000;
const subscribeToUserAgent = () => () => {};
const getUserAgentSnapshot = () => isTvUserAgent(navigator.userAgent);
const getServerUserAgentSnapshot = () => true;

export function VideoPlayer({
  videoUrl,
  episode,
  markers,
  savedPositionSeconds = 0,
  resumePositionReady = true,
  durationSeconds,
  onProgressUpdate,
  onNext,
  onPrevious,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showSkipBtn, setShowSkipBtn] = useState({ recap: false, intro: false });
  const [skipLabel, setSkipLabel] = useState("");
  const [skipTarget, setSkipTarget] = useState(0);
  const [subtitleTrack, setSubtitleTrack] = useState<string | null>(null);
  const [subtitles, setSubtitles] = useState<{ label: string; mode: TextTrackMode }[]>([]);
  const [resuming, setResuming] = useState(false);
  const [playbackError, setPlaybackError] = useState("");
  const useNativeControls = useSyncExternalStore(
    subscribeToUserAgent,
    getUserAgentSnapshot,
    getServerUserAgentSnapshot,
  );

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasResumedRef = useRef(false);
  const lastSavedPositionRef = useRef(0);

  const debouncedSave = useCallback(
    (position: number, dur: number) => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        const completed = isCompleted(position, dur);
        onProgressUpdate(position, dur, completed);
        lastSavedPositionRef.current = position;
      }, SAVE_INTERVAL_MS);
    },
    [onProgressUpdate]
  );

  const saveNow = useCallback(
    (position: number, dur: number) => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
      const completed = isCompleted(position, dur);
      onProgressUpdate(position, dur, completed);
      lastSavedPositionRef.current = position;
    },
    [onProgressUpdate]
  );

  // Resume from saved position when metadata loads.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || hasResumedRef.current || !resumePositionReady) return;
    const handleLoaded = () => {
      const saved = savedPositionSeconds > 0 ? savedPositionSeconds : 0;
      if (saved > 0 && saved < (duration || video.duration)) {
        setResuming(true);
        video.currentTime = saved;
      }
      hasResumedRef.current = true;
      setResuming(false);
    };
    if (video.readyState >= 1) {
      handleLoaded();
      return;
    }
    video.addEventListener("loadedmetadata", handleLoaded);
    return () => video.removeEventListener("loadedmetadata", handleLoaded);
  }, [savedPositionSeconds, duration, resumePositionReady]);

  // Detect skip button visibility based on current time.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const handleTime = () => {
      const t = video.currentTime;
      const m = (markers: any) => m;
      let recapShow = false;
      let introShow = false;
      let label = "";
      let target = 0;

      const ver = markers?.is_verified;
      const conf = (markers?.detection_confidence ?? 0) >= 0.6 || ver;

      if (
        conf &&
        markers?.recap_start_seconds != null &&
        markers?.recap_end_seconds != null &&
        markers.recap_end_seconds > markers.recap_start_seconds &&
        t >= markers.recap_start_seconds &&
        t < markers.recap_end_seconds
      ) {
        recapShow = true;
        label = "تخطي الملخص";
        target = markers.recap_end_seconds;
      } else if (
        conf &&
        markers?.intro_start_seconds != null &&
        markers?.intro_end_seconds != null &&
        markers.intro_end_seconds > markers.intro_start_seconds &&
        t >= markers.intro_start_seconds &&
        t < markers.intro_end_seconds
      ) {
        introShow = true;
        label = "تخطي المقدمة";
        target = markers.intro_end_seconds;
      }

      setShowSkipBtn({ recap: recapShow, intro: introShow });
      setSkipLabel(label);
      setSkipTarget(target);
    };
    video.addEventListener("timeupdate", handleTime);
    return () => video.removeEventListener("timeupdate", handleTime);
  }, [markers]);

  // Timeupdate -> progress bar + periodic save + buffering.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const handleTime = () => {
      setCurrentTime(video.currentTime);
      const bufferedTime = video.buffered.length
        ? video.buffered.end(video.buffered.length - 1)
        : 0;
      setBuffered(bufferedTime);
      setIsBuffering(video.readyState < 3 || video.currentTime > bufferedTime);
      debouncedSave(video.currentTime, video.duration);
    };
    video.addEventListener("timeupdate", handleTime);
    return () => video.removeEventListener("timeupdate", handleTime);
  }, [debouncedSave]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.addEventListener("durationchange", () => setDuration(video.duration));
    video.addEventListener("waiting", () => setIsBuffering(true));
    video.addEventListener("playing", () => setIsBuffering(false));
    video.addEventListener("canplay", () => setIsBuffering(false));
    video.addEventListener("ended", () => {
      setIsPlaying(false);
      saveNow(video.currentTime, video.duration);
    });
    video.addEventListener("pause", () => {
      setIsPlaying(false);
      saveNow(video.currentTime, video.duration);
    });
    video.addEventListener("play", () => setIsPlaying(true));
    video.addEventListener("error", () => {
      setIsBuffering(false);
      toast.error("تعذر تشغيل الفيديو");
    });
    return () => {
      video.removeEventListener("waiting", () => setIsBuffering(true));
      video.removeEventListener("playing", () => setIsBuffering(false));
      video.removeEventListener("canplay", () => setIsBuffering(false));
      video.removeEventListener("ended", () => {});
      video.removeEventListener("pause", () => {});
      video.removeEventListener("play", () => {});
      video.removeEventListener("error", () => {});
    };
  }, [saveNow]);

  // Save on visibility change (tab close / navigate away).
  useEffect(() => {
    const handleVisibility = () => {
      const video = videoRef.current;
      if (video && document.visibilityState === "hidden") {
        saveNow(video.currentTime, video.duration);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [saveNow]);

  // Fullscreen handling.
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      try {
        void video.play().catch(() => {
          setPlaybackError(
            "تعذر تشغيل الفيديو. استخدم زر التشغيل الأصلي أو افتح الفيديو مباشرة.",
          );
        });
      } catch {
        setPlaybackError(
          "تعذر تشغيل الفيديو. استخدم زر التشغيل الأصلي أو افتح الفيديو مباشرة.",
        );
      }
    } else {
      video.pause();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number(e.target.value);
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = (value / 100) * video.duration;
    setCurrentTime(video.currentTime);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    setIsMuted(!isMuted);
    video.muted = !isMuted;
  };

  const setVolumeLevel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    const video = videoRef.current;
    if (!video) return;
    setIsMuted(val === 0);
    setVolume(val);
    video.muted = val === 0;
    video.volume = val;
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const skipSegment = () => {
    const video = videoRef.current;
    if (!video || skipTarget <= 0) return;
    video.currentTime = skipTarget;
    setCurrentTime(skipTarget);
    setShowSkipBtn({ recap: false, intro: false });
    saveNow(video.currentTime, video.duration);
  };

  const handleNext = () => {
    saveNow(currentTime, duration);
    onNext?.();
  };
  const handlePrevious = () => {
    saveNow(currentTime, duration);
    onPrevious?.();
  };

  // Subtitle track handling.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const handleLoad = () => {
      const tracks = Array.from(video.textTracks).filter((t) => t.kind === "subtitles");
      setSubtitles(
        tracks.map((t) => ({ label: t.label || "غير محددة", mode: t.mode }))
      );
      video.textTracks.addEventListener("change", () => {
        const active = tracks.find((t) => t.mode === "showing");
        setSubtitleTrack(active?.label ?? null);
      });
    };
    if (video.readyState >= 1) handleLoad();
    else video.addEventListener("loadedmetadata", handleLoad);
    return () => {
      video.textTracks?.removeEventListener("change", () => {});
    };
  }, []);

  const setSubtitle = (label: string | null) => {
    const video = videoRef.current;
    if (!video) return;
    for (const track of video.textTracks) {
      if (track.kind === "subtitles") {
        track.mode = label && track.label === label ? "showing" : "disabled";
      }
    }
    setSubtitleTrack(label);
  };

  const dur = durationSeconds || duration || 0;
  const completed = isCompleted(currentTime, dur);

  return (
    <div
      ref={containerRef}
      className="tv-aspect-video relative w-full bg-black aspect-video rounded-2xl overflow-hidden group"
      dir="ltr"
    >
      <video
        ref={videoRef}
        className="w-full h-full block"
        tabIndex={0}
        aria-label={episode.title || `الحلقة ${episode.episode_number}`}
        poster={episode.thumbnail_url || undefined}
        controls={useNativeControls}
        preload="metadata"
        playsInline
        src={videoUrl}
        autoPlay={false}
        onError={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          setPlaybackError("تعذر تشغيل الفيديو. تحقق من الاتصال وتوافق صيغة MP4 مع التلفزيون.");
        }}
        onLoadedData={() => setPlaybackError("")}
        onClick={togglePlay}
        onKeyDown={(event) => {
          const key = getTvKey(event.key, event.keyCode);
          if (key === "Enter" || key === " ") {
            event.preventDefault();
            togglePlay();
          } else if (key === "ArrowRight" || key === "ArrowLeft") {
            event.preventDefault();
            const video = videoRef.current;
            if (video) {
              const direction = key === "ArrowRight" ? 1 : -1;
              video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + 10 * direction));
            }
          }
        }}
      />
      {playbackError ? (
        <div
          role="alert"
          className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/90 px-6 text-center text-base text-white"
        >
          <p className="max-w-xl leading-7">{playbackError}</p>
          <a
            href={videoUrl}
            className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/40 bg-hsn-red px-5 font-semibold text-white"
          >
            فتح الفيديو مباشرة
          </a>
        </div>
      ) : null}
      {/* Loading overlay */}
      {!useNativeControls && ((isBuffering && !isPlaying) || resuming) ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 z-20">
          <Loader2 className="w-10 h-10 text-hsn-red" />
          <span className="mt-3 text-sm text-white">
            {resuming ? "استئناف التشغيل…" : "جاري التحميل…"}
          </span>
        </div>
      ) : null}

      {/* Skip intro/recap button */}
      {!useNativeControls &&
        (showSkipBtn.recap || showSkipBtn.intro) &&
        skipTarget > 0 && (
        <button
          onClick={skipSegment}
          className="absolute bottom-10 left-1/2 -translate-x-1/2 z-30 flex min-h-12 items-center gap-2 rounded-full border border-white/20 bg-hsn-red px-5 py-2.5 text-sm font-semibold text-white hover:bg-hsn-red-hover"
        >
          <FastForward size={16} /> {skipLabel}
        </button>
      )}

      {/* Controls overlay */}
      {!useNativeControls ? (
        <div
          className={cn(
            "absolute inset-0 flex flex-col z-30 pointer-events-none",
            showControls ? "opacity-100" : "opacity-0"
          )}
          onFocusCapture={() => setShowControls(true)}
          onMouseEnter={() => setShowControls(true)}
          onMouseLeave={() => {
            if (isPlaying) setShowControls(false);
          }}
        >
        {/* Bottom bar */}
        <div className="absolute bottom-0 left-0 right-0 p-4 pointer-events-auto bg-gradient-to-t from-black/80 via-transparent to-transparent">
          {/* Seek bar */}
          <div className="flex items-center gap-3 mb-2">
            <span className="text-xs text-hsn-text-dim w-16 select-none">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min="0"
              max="100"
              value={dur > 0 ? (currentTime / dur) * 100 : 0}
              onChange={handleSeek}
              className="flex-1 h-1.5 bg-hsn-gray/40 rounded-lg appearance-none cursor-pointer"
            />
            <span className="text-xs text-hsn-text-dim w-16 select-none text-right">
              {formatDuration(dur)}
            </span>
          </div>
          {/* Controls row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handlePrevious}
                disabled={!onPrevious}
                className="flex h-12 min-w-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/35 bg-white/10 px-3 text-white hover:bg-white/20 disabled:opacity-60"
                aria-label="الحلقة السابقة"
              >
                <ChevronLeft size={20} />
                <span className="text-sm font-semibold">السابق</span>
              </button>
              <button
                onClick={togglePlay}
                className="flex h-14 min-w-14 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-red-300 bg-hsn-red px-4 font-bold text-white hover:bg-hsn-red-hover"
                aria-label={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
              >
                {isPlaying ? <Pause size={22} /> : <Play size={22} />}
                <span className="text-sm font-semibold">
                  {isPlaying ? "إيقاف" : "تشغيل"}
                </span>
              </button>
              <button
                onClick={handleNext}
                disabled={!onNext}
                className="flex h-12 min-w-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/35 bg-white/10 px-3 text-white hover:bg-white/20 disabled:opacity-60"
                aria-label="الحلقة التالية"
              >
                <ChevronRight size={20} />
                <span className="text-sm font-semibold">التالي</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={toggleMute}
                className="flex h-12 min-w-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/35 bg-white/10 px-3 text-white hover:bg-white/20"
                aria-label={isMuted ? "تشغيل الصوت" : "كتم الصوت"}
              >
                {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                <span className="text-sm font-semibold">
                  {isMuted ? "الصوت" : "كتم"}
                </span>
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={isMuted ? 0 : volume}
                onChange={setVolumeLevel}
                className="w-24 h-1.5 bg-hsn-gray/40 rounded-lg appearance-none cursor-pointer accent-hsn-red"
              />
              <button
                onClick={() => setPlaybackRate((r) => (r === 2 ? 1 : r + 0.5))}
                className="flex h-12 min-w-12 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-white/35 bg-white/10 px-3 text-sm text-white hover:bg-white/20"
                aria-label="سرعة التشغيل"
              >
                {playbackRate}×
                <span>السرعة</span>
              </button>
              {subtitles.length > 0 && (
                <button
                  onClick={() => setSubtitle(subtitleTrack ? null : subtitles[0].label)}
                  className="flex h-12 min-w-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/35 bg-white/10 px-3 text-sm text-white hover:bg-white/20"
                  aria-label="الترجمات"
                >
                  <RotateCcw size={16} />
                  <span>الترجمة</span>
                </button>
              )}
              <button
                onClick={toggleFullscreen}
                className="flex h-12 min-w-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/35 bg-white/10 px-3 text-white hover:bg-white/20"
                aria-label={isFullscreen ? "استعادة الشاشة" : "شاشة كاملة"}
              >
                {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
                <span className="text-sm font-semibold">
                  {isFullscreen ? "استعادة" : "ملء الشاشة"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
      ) : null}

      {/* Completion banner */}
      {completed && currentTime > 0 && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 glass-panel px-4 py-2 rounded-full text-xs font-bold text-hsn-red border border-hsn-red/50">
          تم إكمال الحلقة
        </div>
      )}
    </div>
  );
}

export default VideoPlayer;
