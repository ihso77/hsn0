"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Play, Sparkles } from "lucide-react";
import { Carousel } from "@/components/carousel";
import { EpisodeLoadError } from "@/components/episode-load-error";
import { EpisodeCard } from "@/components/episode-card";
import { Skeleton } from "@/components/ui/skeleton";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface EpisodeSummary {
  id: string;
  episode_number: number;
  title?: string | null;
  duration_seconds?: number | null;
  thumbnail_url?: string | null;
  available: boolean;
}

interface HomeClientProps {
  series: any;
  seasons: any[];
  episodes: EpisodeSummary[];
  episodeLoadError: boolean;
  episodeSetupRequired: boolean;
}

export function HomeClient({
  series,
  seasons,
  episodes,
  episodeLoadError,
  episodeSetupRequired,
}: HomeClientProps) {
  const [continueWatching, setContinueWatching] = useState<any[]>([]);
  const [progressLoading, setProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState("");
  const firstEpisode = episodes.find((episode) => episode.available);

  useEffect(() => {
    let active = true;
    const loadProgress = async () => {
      try {
        const supabase = createBrowserSupabaseClient();
        if (!supabase) return;

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        const user = session?.user ?? null;

        if (!user) {
          const items: any[] = [];
          for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (!key || !key.startsWith("hsn_progress_")) continue;
            try {
              const value = JSON.parse(localStorage.getItem(key) ?? "{}");
              items.push({
                episode_id: key.replace("hsn_progress_", ""),
                ...value,
              });
            } catch {
              continue;
            }
          }
          items.sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0));
          const recent = items.slice(0, 6);
          if (recent.length === 0) return;

          const { data: guestEpisodes, error } = await supabase
            .from("episodes")
            .select("id, title, episode_number, duration_seconds, thumbnail_url, seasons (season_number)")
            .in("id", recent.map((item) => item.episode_id));
          if (error) throw error;
          const episodeById = new Map((guestEpisodes ?? []).map((episode) => [episode.id, episode]));
          if (active) {
            setContinueWatching(
              recent
                .map((item) => ({ ...item, episodes: episodeById.get(item.episode_id) }))
                .filter((item) => item.episodes),
            );
          }
          return;
        }

        const { data, error } = await supabase
          .from("watch_progress")
          .select("episode_id, position_seconds, duration_seconds, updated_at, episodes!inner (id, title, episode_number, duration_seconds, thumbnail_url, seasons (season_number))")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(6);
        if (error) throw error;
        if (active) setContinueWatching(data ?? []);
      } catch {
        if (active) {
          setProgressError("تعذر تحميل سجل المشاهدة الآن. يمكنك متابعة تصفح الحلقات.");
        }
      } finally {
        if (active) setProgressLoading(false);
      }
    };

    void loadProgress();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen">
      <section className="hero-atmosphere relative isolate overflow-hidden">
        <div className="tv-home-hero container relative mx-auto flex max-w-[1600px] flex-col-reverse items-center justify-center gap-8 px-5 py-10 md:flex-row md:gap-14 md:px-8 md:py-14">
          <div className="relative z-10 w-full max-w-2xl text-center md:text-right">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-hsn-amber/25 bg-black/65 px-4 py-2 text-xs font-semibold tracking-[0.18em] text-hsn-amber">
              <Sparkles size={14} />
              HSN / SERIES
            </div>
            <p className="mb-2 text-sm font-medium tracking-[0.32em] text-white/65">
              الطريق إلى البيت اختفى
            </p>
            <h1 className="text-6xl font-black leading-none tracking-[0.12em] text-white sm:text-7xl lg:text-8xl 2xl:text-[7.5rem]">
              FROM
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-base leading-8 text-white/75 sm:text-lg md:mx-0">
              {series?.description ||
                "مدينة محاطة بالغابة، وطريق لا يقود إلى الخارج. حين يحلّ الليل، يبدأ الخوف الحقيقي."}
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row md:justify-start">
              <Link
                href={firstEpisode ? `/watch/${firstEpisode.id}` : "/from/season/4"}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-hsn-red px-7 py-3 font-semibold text-white transition-colors hover:bg-hsn-red-hover"
              >
                <Play size={18} fill="currentColor" />
                مشاهدة الآن
              </Link>
              <Link
                href="/from/season/4"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-7 py-3 font-semibold text-white transition-colors hover:border-hsn-amber/50 hover:text-hsn-amber"
              >
                استعراض الحلقات
                <ArrowLeft size={17} />
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-white/60 md:justify-start">
              <span>الموسم الرابع</span>
              <span className="hidden h-4 w-px bg-white/25 sm:block" />
              <span>{episodes.length} حلقات متاحة</span>
              <span className="hidden h-4 w-px bg-white/25 sm:block" />
              <span>أجواء غموض وتشويق</span>
            </div>
          </div>

          <figure className="poster-frame relative z-10 w-[70vw] max-w-[300px] shrink-0 overflow-hidden rounded-[1.4rem] border border-white/15 bg-hsn-charcoal sm:w-[58vw] sm:max-w-[350px] md:w-[32vw] md:max-w-[390px]">
            <div className="tv-aspect-poster relative aspect-[3/4]">
              <Image
                src="/media/night-forest.svg"
                alt="رسم أصلي لغابة ليلية من HSN"
                fill
                loading="eager"
                sizes="(max-width: 768px) 70vw, 390px"
                className="object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/[0.04]" />
            </div>
            <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/90 to-transparent px-4 pb-4 pt-12 text-xs text-white/85">
              <span className="font-semibold tracking-[0.2em]">SEASON FOUR</span>
              <span className="rounded-full border border-white/20 bg-black/35 px-3 py-1">الموسم 4</span>
            </figcaption>
          </figure>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-hsn-black to-transparent" />
      </section>

      <div className="container mx-auto max-w-[1600px] px-5 pb-16 md:px-8">
        <section className="border-b scene-separator py-12 md:py-14">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold tracking-[0.25em] text-hsn-amber">اختَر طريقك</p>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">المواسم</h2>
            </div>
            <Link href="/from" className="text-sm text-hsn-text-dim transition hover:text-hsn-amber">
              صفحة المسلسل
            </Link>
          </div>
          <div className="flex flex-wrap gap-3">
            {seasons.length > 0 ? (
              seasons.map((season: any) => (
                <Link
                  key={season.id}
                  href={`/from/season/${season.season_number}`}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-5 py-3 text-sm text-white/85 transition hover:border-hsn-amber/40 hover:bg-hsn-amber/10 hover:text-hsn-amber"
                >
                  الموسم {season.season_number}
                </Link>
              ))
            ) : (
              <p className="text-sm text-hsn-text-dim">لا توجد مواسم مضافة حالياً.</p>
            )}
          </div>
        </section>

        <section className="border-b scene-separator py-12 md:py-14">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold tracking-[0.25em] text-hsn-amber">لا تترك أثراً</p>
              <h2 className="text-2xl font-bold text-white sm:text-3xl">حلقات الموسم الرابع</h2>
            </div>
            <Link
              href="/from/season/4"
              className="inline-flex items-center gap-2 text-sm text-hsn-text-dim transition hover:text-hsn-amber"
            >
              جميع الحلقات <ArrowLeft size={16} />
            </Link>
          </div>
          {episodeLoadError ? (
            <EpisodeLoadError
              seasonNumber={4}
              compact
              setupRequired={episodeSetupRequired}
            />
          ) : episodes.length > 0 ? (
            <Carousel showArrows>
              {episodes.map((episode) => (
                <div key={episode.id} dir="rtl" className="w-[18rem] shrink-0 px-2 2xl:w-[21rem]">
                  {episode.available ? (
                    <Link href={`/watch/${episode.id}`} className="block">
                      <EpisodeCard episode={episode} available />
                    </Link>
                  ) : (
                    <EpisodeCard episode={episode} available={episode.available} />
                  )}
                </div>
              ))}
            </Carousel>
          ) : (
            <div className="cinema-panel rounded-2xl p-6 text-sm leading-7 text-hsn-text-dim">
              لا توجد حلقات مسجلة لهذا الموسم بعد.
            </div>
          )}
        </section>

        <section className="py-12 md:py-14">
          <div className="mb-6">
            <p className="mb-2 text-xs font-bold tracking-[0.25em] text-hsn-amber">عد من حيث توقفت</p>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">إكمال المشاهدة</h2>
          </div>
          {progressLoading ? (
            <div className="flex gap-4 overflow-hidden">
              {[1, 2, 3].map((item) => (
                <div key={item} className="w-[18rem] shrink-0">
                  <Skeleton className="tv-aspect-video mb-3 aspect-video rounded-2xl" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ))}
            </div>
          ) : progressError ? (
            <div role="status" className="cinema-panel rounded-2xl p-5 text-sm text-hsn-text-dim">
              {progressError}
            </div>
          ) : continueWatching.length === 0 ? (
            <div className="cinema-panel flex flex-col items-start gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <div>
                <p className="font-semibold text-white">لا توجد حلقات متوقفة مؤقتاً</p>
                <p className="mt-1 text-sm text-hsn-text-dim">ابدأ المشاهدة وستجدها هنا في المرة القادمة.</p>
              </div>
              <Link
                href="/from/season/4"
                className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-hsn-amber/40 hover:text-hsn-amber"
              >
                تصفّح الحلقات
              </Link>
            </div>
          ) : (
            <Carousel showArrows>
              {continueWatching.map((item) => {
                const episode = item.episodes;
                if (!episode) return null;
                return (
                  <div key={item.episode_id ?? episode.id} dir="rtl" className="w-[18rem] shrink-0 px-2 2xl:w-[21rem]">
                    <Link href={`/watch/${episode.id}`} className="block">
                      <EpisodeCard
                        episode={episode}
                        progress={{
                          position_seconds: item.position_seconds ?? 0,
                          duration_seconds: item.duration_seconds ?? episode.duration_seconds ?? 0,
                          completed: item.completed ?? false,
                        }}
                      />
                    </Link>
                  </div>
                );
              })}
            </Carousel>
          )}
        </section>
      </div>
    </div>
  );
}

export default HomeClient;
