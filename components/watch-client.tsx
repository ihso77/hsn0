"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { VideoPlayer } from "@/components/player/video-player";
import { toast } from "sonner";
import { formatDuration } from "@/lib/utils";

interface WatchClientProps {
  episode: any;
  videoUrl: string;
  markers: any;
  r2Configured: boolean;
}

export function WatchClient({
  episode,
  videoUrl,
  markers,
  r2Configured,
}: WatchClientProps) {
  const [progress, setProgress] = useState<{
    position_seconds: number;
    duration_seconds: number;
    completed: boolean;
  } | null>(null);
  const [progressError, setProgressError] = useState("");
  const [progressLoaded, setProgressLoaded] = useState(false);
  const supabase = createBrowserSupabaseClient();

  useEffect(() => {
    let active = true;
    const fetchProgress = async () => {
      if (!supabase) {
        setProgressLoaded(true);
        return;
      }
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) return;

        const { data, error } = await supabase
          .from("watch_progress")
          .select("*")
          .eq("user_id", user.id)
          .eq("episode_id", episode.id)
          .maybeSingle();
        if (error) throw error;
        if (active) setProgress(data || null);
      } catch {
        if (active) {
          setProgressError(
            "تعذر استعادة موضع المشاهدة المحفوظ؛ ستبدأ الحلقة من البداية."
          );
        }
      } finally {
        if (active) setProgressLoaded(true);
      }
    };
    void fetchProgress();

    return () => {
      active = false;
    };
  }, [supabase, episode.id]);

  const handleProgressUpdate = useCallback(
    async (position: number, dur: number, completed: boolean) => {
      const payload = {
        episode_id: episode.id,
        position_seconds: Math.floor(position),
        duration_seconds: Math.floor(dur),
        completed,
        updated_at: new Date().toISOString(),
      };

      if (!supabase) {
        try {
          const key = `hsn_progress_${episode.id}`;
          const existing = localStorage.getItem(key);
          let prev: any = {};
          if (existing) prev = JSON.parse(existing);
          const cur = prev.position_seconds ?? 0;
          if (position >= cur || !prev.position_seconds) {
            localStorage.setItem(
              key,
              JSON.stringify({ ...payload, updated_at: payload.updated_at })
            );
          }
        } catch {}
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      try {
        await supabase.from("watch_progress").upsert(
          {
            user_id: user.id,
            ...payload,
          },
          { onConflict: "user_id,episode_id" }
        );
      } catch {
        // ignore
      }
    },
    [supabase, episode.id]
  );

  if (!r2Configured) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-20">
        <h3 className="text-white font-medium">الإعدادات ناقصة</h3>
        <p className="text-hsn-text-dim mt-2 max-w-xs">
          لم يتم تكوين Cloudflare R2 بعد. أضف متغيرات البيئة (R2_*) وقم برفع
          الفيديوهات عبر `npm run media:upload`.
        </p>
      </div>
    );
  }

  const seasonNumber = episode.seasons?.season_number ?? 0;
  const epNumber = episode.episode_number;

  return (
    <div className="min-h-screen bg-hsn-black">
      <div className="container mx-auto px-6 py-8">
        <nav className="flex items-center gap-2 mb-6 text-sm text-hsn-text-dim">
          <Link href="/" className="hover:text-white">
            الرئيسية
          </Link>
          <span className="mx-1 text-hsn-gray">/</span>
          <Link href="/from" className="hover:text-white">
            المسلسل
          </Link>
          <span className="mx-1 text-hsn-gray">/</span>
          <Link href={`/from/season/${seasonNumber}`} className="hover:text-white">
            الموسم {seasonNumber}
          </Link>
          <span className="mx-1 text-hsn-gray">/</span>
          <span className="text-white">الحلقة {epNumber}</span>
        </nav>

        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8">
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl">
              <VideoPlayer
                videoUrl={videoUrl}
                episode={{
                  id: episode.id,
                  title: episode.title,
                  thumbnail_url: episode.thumbnail_url,
                  duration_seconds: episode.duration_seconds,
                  episode_number: epNumber,
                }}
                markers={markers}
                savedPositionSeconds={progress?.position_seconds ?? 0}
                resumePositionReady={progressLoaded}
                durationSeconds={
                  progress?.duration_seconds ??
                  episode.duration_seconds ??
                  0
                }
                onProgressUpdate={handleProgressUpdate}
              />
            </div>
            {videoUrl ? (
              <a
                href={videoUrl}
                className="mt-4 flex min-h-12 items-center justify-center rounded-xl border border-white/30 bg-hsn-surface px-4 text-center font-semibold text-white"
              >
                فتح الفيديو مباشرة إذا لم يعمل المشغل
              </a>
            ) : null}
          </div>

          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className="rounded-xl border border-hsn-border bg-hsn-surface p-6">
              <h1 className="text-2xl font-bold text-white mb-2">
                {episode.title || `الحلقة ${epNumber}`}
              </h1>
              <p className="text-hsn-text-dim text-sm mb-4">
                الموسم {seasonNumber} • الحلقة {epNumber}
                {episode.duration_seconds
                  ? ` • ${formatDuration(episode.duration_seconds)}`
                  : ""}
              </p>
              <p className="text-hsn-text-dim leading-relaxed">
                {episode.description ||
                "لا يوجد وصف متاح لهذه الحلقة."}
              </p>
              {progressError ? (
                <p role="status" className="mt-3 text-sm text-hsn-text-dim">
                  {progressError}
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-hsn-border bg-hsn-surface p-4">
              <h3 className="text-sm font-semibold text-white mb-3">الخيارات</h3>
              <div className="space-y-2">
                <button
                  onClick={() => toast.info("سيتم تشغيل الحلقة التالية تلقائياً")}
                  className="w-full py-3 px-4 rounded-lg bg-hsn-surface-hover text-left text-sm text-white hover:bg-hsn-red/10 transition-colors"
                >
                  تشغيل الحلقة التالية
                </button>
                <button
                  onClick={() => toast.info("الرجوع إلى الحلقة السابقة")}
                  className="w-full py-3 px-4 rounded-lg bg-hsn-surface-hover text-left text-sm text-white hover:bg-hsn-red/10 transition-colors"
                >
                  الحلقة السابقة
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WatchClient;
