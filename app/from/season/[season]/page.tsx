import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { EpisodeCard } from "@/components/episode-card";
import { EpisodeLoadError } from "@/components/episode-load-error";
import { getEpisodesBySeason, getSeasons, getSeries } from "@/lib/queries";

export const instant = false;

interface SeasonPageProps {
  params: Promise<{ season: string }>;
}

export default async function SeasonPage({ params }: SeasonPageProps) {
  const paramsValue = await params;
  const seasonNumber = Number(paramsValue.season);
  if (!Number.isSafeInteger(seasonNumber) || seasonNumber < 1) return notFound();

  const { data: series, error } = await getSeries();
  if (error === "supabase_not_configured") {
    return (
      <div className="container mx-auto flex min-h-[65vh] max-w-3xl items-center px-6 py-16">
        <div className="cinema-panel w-full rounded-3xl p-8 text-center sm:p-12">
          <p className="mb-3 text-xs font-bold tracking-[0.3em] text-hsn-amber">HSN / FROM</p>
          <h1 className="text-2xl font-bold text-white">إعداد المنصة</h1>
          <p className="mt-3 text-sm leading-7 text-hsn-text-dim">
            أضف إعدادات Supabase في ملف البيئة وشغّل ترحيلات قاعدة البيانات لعرض الحلقات.
          </p>
        </div>
      </div>
    );
  }
  if (!series) return notFound();

  const { data: seasons, error: seasonsError } = await getSeasons(series.id);
  if (seasonsError) {
    return (
      <section className="container mx-auto max-w-3xl px-5 py-14 md:px-8">
        <EpisodeLoadError
          seasonNumber={seasonNumber}
          setupRequired={seasonsError === "supabase_not_configured"}
        />
      </section>
    );
  }
  const targetSeason = seasons?.find((season: any) => season.season_number === seasonNumber);
  const { data: episodes, error: episodesError } = targetSeason
    ? await getEpisodesBySeason(targetSeason.id)
    : { data: [], error: null };
  if (episodesError) {
    return (
      <section className="container mx-auto max-w-3xl px-5 py-14 md:px-8">
        <EpisodeLoadError
          seasonNumber={seasonNumber}
          setupRequired={episodesError === "supabase_not_configured"}
        />
      </section>
    );
  }

  return (
    <div className="min-h-screen">
      <section className="hero-atmosphere relative isolate overflow-hidden border-b scene-separator">
        <div className="tv-season-hero container relative mx-auto flex max-w-[1600px] flex-col-reverse items-center gap-8 px-5 py-10 md:flex-row md:gap-12 md:px-8 md:py-14">
          <div className="relative z-10 w-full max-w-2xl text-center md:text-right">
            <Link
              href="/from"
              className="mb-7 inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-hsn-amber"
            >
              <ArrowRight size={16} />
              صفحة المسلسل
            </Link>
            <p className="mb-3 text-xs font-bold tracking-[0.28em] text-hsn-amber">
              FROM / SEASON {String(seasonNumber).padStart(2, "0")}
            </p>
            <h1 className="text-4xl font-black text-white sm:text-5xl lg:text-6xl">
              الموسم {seasonNumber}
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
              {series.description ||
                "كل ليلة تكشف سرّاً جديداً. اختر حلقتك، ولا تترك الطريق قبل حلول الظلام."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
              <span className="rounded-full border border-white/15 bg-black/25 px-4 py-2 text-sm text-white/80">
                {episodes?.length ?? 0} حلقات
              </span>
              <span className="rounded-full border border-hsn-amber/25 bg-hsn-amber/10 px-4 py-2 text-sm text-hsn-amber">
                {episodes?.filter((episode: any) =>
                  Array.isArray(episode.video_assets)
                    ? episode.video_assets.some((asset: { is_available: boolean }) => asset.is_available)
                    : false,
                ).length ?? 0}{" "}
                متاحة للمشاهدة
              </span>
            </div>
          </div>

          <div className="poster-frame relative z-10 w-[56vw] max-w-[230px] shrink-0 overflow-hidden rounded-[1.25rem] border border-white/15 bg-hsn-charcoal sm:w-[42vw] sm:max-w-[265px] 2xl:w-[24vw] 2xl:max-w-[340px]">
            <div className="tv-aspect-poster relative aspect-[3/4]">
              {seasonNumber === 4 ? (
                <Image
                  src="/media/night-forest.svg"
                  alt="رسم أصلي لغابة ليلية من HSN"
                  fill
                  loading="eager"
                  sizes="(max-width: 768px) 56vw, 265px"
                  className="object-cover"
                />
              ) : (
                <div className="episode-still episode-still-3 absolute inset-0 flex items-end p-5" aria-hidden="true">
                  <span className="text-2xl font-black tracking-[0.18em] text-white">FROM</span>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-hsn-black to-transparent" />
      </section>

      <section className="container mx-auto max-w-[1600px] px-5 py-10 md:px-8 md:py-14">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold tracking-[0.25em] text-hsn-amber">CHAPTERS</p>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">حلقات الموسم {seasonNumber}</h2>
          </div>
          <Link
            href="/from"
            className="inline-flex items-center gap-2 text-sm text-hsn-text-dim transition hover:text-white"
          >
            <ArrowRight size={16} />
            العودة إلى المسلسل
          </Link>
        </div>

        {episodes && episodes.length > 0 ? (
          <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {episodes.map((episode: any) => {
              const available = Array.isArray(episode.video_assets)
                ? episode.video_assets.some((asset: { is_available: boolean }) => asset.is_available)
                : false;
              const card = (
                <EpisodeCard
                  episode={{
                    id: episode.id,
                    episode_number: episode.episode_number,
                    title: episode.title,
                    duration_seconds: episode.duration_seconds,
                    thumbnail_url: episode.thumbnail_url,
                  }}
                  available={available}
                />
              );

              return available ? (
                <Link
                  key={episode.id}
                  href={`/watch/${episode.id}`}
                  className="block rounded-2xl focus-visible:outline-offset-4"
                >
                  {card}
                </Link>
              ) : (
                <div key={episode.id} className="opacity-85">
                  {card}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="cinema-panel rounded-3xl px-6 py-12 text-center sm:px-10">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white/5 text-hsn-amber">
              <Play size={22} />
            </div>
            <h3 className="text-lg font-semibold text-white">لا توجد حلقات لهذا الموسم بعد</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-hsn-text-dim">
              {targetSeason
                ? "لم تتم إضافة حلقات لهذا الموسم بعد."
                : "لم تتم إضافة بيانات هذا الموسم إلى قاعدة البيانات بعد."}
            </p>
            <Link
              href="/from"
              className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-hsn-amber/40 hover:text-hsn-amber"
            >
              العودة إلى صفحة FROM
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
