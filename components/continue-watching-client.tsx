"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { formatDuration } from "@/lib/utils";
import { Play } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface ContinueWatchingClientProps {
  initialProgress: any[];
  isAuthenticated: boolean;
}

export function ContinueWatchingClient({
  initialProgress,
  isAuthenticated,
}: ContinueWatchingClientProps) {
  const [progress, setProgress] = useState<any[]>(initialProgress);
  const [loading, setLoading] = useState(!isAuthenticated);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (isAuthenticated) return;

    const loadGuestProgress = async () => {
      try {
        const supabase = createBrowserSupabaseClient();
        const items: any[] = [];
        for (let index = 0; index < localStorage.length; index += 1) {
          const key = localStorage.key(index);
          if (!key || !key.startsWith("hsn_progress_")) continue;
          try {
            const value = JSON.parse(localStorage.getItem(key) ?? "{}");
            items.push({ episode_id: key.replace("hsn_progress_", ""), ...value });
          } catch {
            continue;
          }
        }
        items.sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0));
        const recent = items.slice(0, 6);
        if (recent.length === 0) {
          setProgress([]);
          return;
        }
        if (!supabase) {
          setLoadError("تعذر الاتصال بقاعدة البيانات لتحميل تفاصيل الحلقات.");
          return;
        }

        const { data, error } = await supabase
          .from("episodes")
          .select("id, title, episode_number, duration_seconds, thumbnail_url, seasons (season_number)")
          .in("id", recent.map((item) => item.episode_id));
        if (error) throw error;

        const episodesById = new Map((data ?? []).map((episode) => [episode.id, episode]));
        setProgress(
          recent
            .map((item) => ({ ...item, episodes: episodesById.get(item.episode_id) }))
            .filter((item) => item.episodes),
        );
      } catch {
        setLoadError("تعذر تحميل سجل المشاهدة الآن. أعد المحاولة بعد قليل.");
      } finally {
        setLoading(false);
      }
    };

    void loadGuestProgress();
  }, [isAuthenticated]);

  if (loading) {
    return (
      <div role="status" className="container mx-auto min-h-[55vh] max-w-7xl px-5 py-12 md:px-8">
        <div className="mb-6 h-8 w-64 rounded bg-hsn-surface" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="cinema-panel rounded-2xl p-4">
              <div className="tv-aspect-video mb-4 aspect-video rounded-xl bg-hsn-surface" />
              <div className="h-4 w-3/4 rounded bg-hsn-surface" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="container mx-auto flex min-h-[55vh] max-w-3xl items-center px-5 py-12">
        <div role="alert" className="cinema-panel w-full rounded-3xl p-8 text-center">
          <h2 className="font-semibold text-white">تعذر إكمال التحميل</h2>
          <p className="mt-2 text-sm text-hsn-text-dim">{loadError}</p>
        </div>
      </div>
    );
  }

  if (progress.length === 0) {
    return (
      <div className="container mx-auto flex min-h-[55vh] max-w-7xl items-center justify-center px-5 py-12 md:px-8">
        <div className="cinema-panel w-full max-w-2xl rounded-3xl px-6 py-12 text-center sm:px-10">
          <Play size={40} className="mx-auto mb-4 text-hsn-amber" />
          <h3 className="mb-2 text-xl font-semibold text-white">لا يوجد محتوى للاستئناف</h3>
          <p className="mx-auto max-w-md text-sm leading-7 text-hsn-text-dim">
            ابدأ بمشاهدة أي حلقة من سلسلة FROM وستظهر هنا لإكمالها لاحقاً.
          </p>
          <Link
            href="/from/season/4"
            className="mt-6 inline-flex rounded-full bg-gradient-to-br from-hsn-red to-[#8f2630] px-6 py-3 text-sm font-semibold text-white transition hover:brightness-110"
          >
            استعراض الحلقات
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      <div className="lg:w-1/3">
        <div className="sticky top-8">
          <h2 className="text-xl font-bold text-white mb-4">آخر الحلقات المشاهدة</h2>
          <div className="space-y-3">
            {progress.map((p: any) => {
              const ep = p.episodes;
              const position = p.position_seconds || 0;
              const dur = p.duration_seconds || ep.duration_seconds || 0;
              const pct = dur > 0 ? Math.round((position / dur) * 100) : 0;
              return (
                <Link
                  key={p.episode_id}
                  href={`/watch/${p.episode_id}`}
                  className="block"
                >
                  <div className="flex items-center gap-4 p-4 rounded-xl border border-hsn-border bg-hsn-surface hover:border-hsn-red/50 transition-colors group">
                    <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-hsn-charcoal">
                      {ep.thumbnail_url ? (
                        <Image
                          src={ep.thumbnail_url}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="96px"
                        />
                      ) : (
                        <div className="episode-still episode-still-2 absolute inset-0" aria-hidden="true" />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/15 text-[10px] font-bold text-white">
                        {ep.episode_number}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {ep.title || `الحلقة ${ep.episode_number}`}
                      </p>
                      <p className="text-xs text-hsn-text-dim truncate">
                        الموسم {ep.seasons?.season_number ?? "-"} • الحلقة {ep.episode_number}
                      </p>
                      <div className="w-full h-1.5 bg-hsn-gray/40 rounded-full mt-2 overflow-hidden">
                        <div className="h-full bg-hsn-red" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="text-[10px] text-hsn-text-dim mt-1">
                        {formatDuration(position)} / {formatDuration(dur)}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="lg:w-2/3">
        <h2 className="text-xl font-bold text-white mb-6">متابعة من حيث توقفت</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {progress.map((p: any) => {
            const ep = p.episodes;
            const position = p.position_seconds || 0;
            const dur = p.duration_seconds || ep.duration_seconds || 0;
            const completed = p.completed || (dur > 0 && position / dur >= 0.95);
            return (
              <Card
                key={p.episode_id}
                className="glass-panel p-5 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-hsn-red uppercase tracking-wider">
                      الموسم {ep.seasons?.season_number ?? "-"}
                    </span>
                    {completed ? (
                      <span className="text-xs text-hsn-red font-bold">مكتملة</span>
                    ) : null}
                  </div>
                  <h3 className="text-lg font-bold text-white mb-1 truncate">
                    {ep.title || `الحلقة ${ep.episode_number}`}
                  </h3>
                  <p className="text-xs text-hsn-text-dim mb-3">
                    التوقف عند {formatDuration(position)} من {formatDuration(dur)}
                  </p>
                </div>
                <Link
                  href={`/watch/${p.episode_id}`}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-hsn-red to-[#8f2630] py-3 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  <Play size={16} />
                  {completed ? "إعادة المشاهدة" : "استئناف المشاهدة"}
                </Link>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default ContinueWatchingClient;
