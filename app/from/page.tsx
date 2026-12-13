import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Play } from "lucide-react";
import { EpisodeLoadError } from "@/components/episode-load-error";
import { EpisodeCard } from "@/components/episode-card";
import { getEpisodesBySeason, getSeasons, getSeries } from "@/lib/queries";

export const instant = false;

export default async function FromSeriesPage() {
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
          seasonNumber={4}
          setupRequired={seasonsError === "supabase_not_configured"}
        />
      </section>
    );
  }
  const season4 = seasons?.find((season: any) => season.season_number === 4);
  const { data: episodes, error: episodesError } = season4
    ? await getEpisodesBySeason(season4.id)
    : { data: [], error: null };
  if (episodesError) {
    return (
      <section className="container mx-auto max-w-3xl px-5 py-14 md:px-8">
        <EpisodeLoadError
          seasonNumber={4}
          setupRequired={episodesError === "supabase_not_configured"}
        />
      </section>
    );
  }
  const firstAvailable = episodes?.find((episode: any) =>
    Array.isArray(episode.video_assets)
      ? episode.video_assets.some((asset: { is_available: boolean }) => asset.is_available)
      : false,
  );
  const firstEpisode = firstAvailable ?? null;

  return (
    <div className="min-h-screen">
      <section className="hero-atmosphere relative isolate overflow-hidden border-b scene-separator">
        <div className="tv-from-hero container relative mx-auto flex max-w-[1600px] flex-col-reverse items-center gap-8 px-5 py-12 md:flex-row md:gap-14 md:px-8">
          <div className="relative z-10 w-full max-w-2xl text-center md:text-right">
            <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-hsn-amber">
              <ChevronRight size={16} />
              الرئيسية
            </Link>
            <p className="mb-3 text-xs font-bold tracking-[0.28em] text-hsn-amber">HSN SERIES</p>
            <h1 className="text-5xl font-black tracking-[0.1em] text-white sm:text-6xl lg:text-7xl">
              {series.title}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-8 text-white/70 sm:text-lg">
              {series.description ||
                "مدينة محاطة بالغابة، وطريق لا يقود إلى الخارج. حين يحلّ الليل، يبدأ الخوف الحقيقي."}
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3 md:justify-start">
              {firstEpisode ? (
                <Link
                  href={`/watch/${firstEpisode.id}`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-hsn-red px-7 py-3 font-semibold text-white transition-colors hover:bg-hsn-red-hover"
                >
                  <Play size={17} fill="currentColor" />
                  شاهد الآن
                </Link>
              ) : null}
              <Link
                href="#episodes"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-7 py-3 font-semibold text-white transition hover:border-hsn-amber/50 hover:text-hsn-amber"
              >
                استعراض الحلقات
                <ArrowLeft size={17} />
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-3 text-xs md:justify-start">
              {seasons?.map((season: any) => (
                <Link
                  key={season.id}
                  href={`/from/season/${season.season_number}`}
                  className="rounded-full border border-white/10 bg-black/25 px-4 py-2 text-white/75 transition hover:border-hsn-amber/40 hover:text-hsn-amber"
                >
                  الموسم {season.season_number}
                </Link>
              ))}
            </div>
          </div>

          <figure className="poster-frame relative z-10 w-[66vw] max-w-[285px] shrink-0 overflow-hidden rounded-[1.4rem] border border-white/15 bg-hsn-charcoal sm:w-[50vw] sm:max-w-[330px] md:w-[30vw] md:max-w-[370px] 2xl:max-w-[440px]">
            <div className="tv-aspect-poster relative aspect-[3/4]">
              <Image
                src="/media/night-forest.svg"
                alt="رسم أصلي لغابة ليلية من HSN"
                fill
                loading="eager"
                sizes="(max-width: 768px) 66vw, 370px"
                className="object-cover"
              />
            </div>
          </figure>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-hsn-black to-transparent" />
      </section>

      <section id="episodes" className="container mx-auto max-w-[1600px] px-5 py-12 md:px-8 md:py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold tracking-[0.25em] text-hsn-amber">الليل يقترب</p>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">حلقات الموسم الرابع</h2>
            <p className="mt-2 text-sm text-hsn-text-dim">
              {episodes?.length ?? 0} حلقات — اختر الحلقة التي تريد مشاهدتها.
            </p>
          </div>
          {season4 ? (
            <Link
              href={`/from/season/${season4.season_number}`}
              className="inline-flex items-center gap-2 text-sm font-semibold text-hsn-amber transition hover:text-white"
            >
              صفحة الموسم <ArrowLeft size={16} />
            </Link>
          ) : null}
        </div>

        {episodes && episodes.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {episodes.map((episode: any) => {
              const available = Array.isArray(episode.video_assets)
                ? episode.video_assets.some((asset: { is_available: boolean }) => asset.is_available)
                : false;

              return (
                <Link
                  key={episode.id}
                  href={available ? `/watch/${episode.id}` : `/from/season/4`}
                  className="block rounded-2xl focus-visible:outline-offset-4"
                >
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
                </Link>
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
              لم تُسجّل بيانات حلقات الموسم الرابع في قاعدة البيانات حتى الآن.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
