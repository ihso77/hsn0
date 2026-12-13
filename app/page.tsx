import { Suspense } from "react";
import { io } from "next/cache";
import { getSeries, getSeasons, getEpisodesBySeason } from "@/lib/queries";
import { HomeClient } from "@/components/home-client";

export const instant = false;

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-hsn-black flex items-center justify-center text-white">
          جاري تحميل الصفحة…
        </div>
      }
    >
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await io();

  const { data: series, error } = await getSeries();
  if (error === "supabase_not_configured") {
    return (
      <div className="min-h-screen bg-hsn-black flex items-center justify-center px-6">
        <div className="glass-panel p-8 rounded-2xl shadow-2xl border border-hsn-border">
          <h2 className="text-xl font-bold text-white mb-4">إعداد المنصة</h2>
          <p className="text-hsn-text-dim mb-6">
            لم يتم تكوين Supabase بعد. أضف NEXT_PUBLIC_SUPABASE_URL و
            NEXT_PUBLIC_SUPABASE_ANON_KEY في ملف .env.local، ثم شغّل base البيانات
            باستخدام ملف supabase/migrations/001_initial.sql، وأعد تشغيل الخادم.
          </p>
        </div>
      </div>
    );
  }
  if (!series) {
    return (
      <div className="container mx-auto flex min-h-[65vh] max-w-3xl items-center px-6 py-16">
        <div className="cinema-panel w-full rounded-3xl p-8 text-center sm:p-12">
          <p className="mb-3 text-xs font-bold tracking-[0.3em] text-hsn-amber">HSN / FROM</p>
          <h1 className="text-2xl font-bold text-white">تعذر تحميل مكتبة المسلسل</h1>
          <p className="mt-3 text-sm leading-7 text-hsn-text-dim">
            تحقق من اتصال قاعدة البيانات وإعدادها، ثم أعد تحميل الصفحة.
          </p>
        </div>
      </div>
    );
  }
  const { data: seasons, error: seasonsError } = await getSeasons(series.id);
  const season4 = seasons?.find((season: any) => season.season_number === 4);
  const { data: seasonEpisodes, error: episodesError } = season4
    ? await getEpisodesBySeason(season4.id)
    : { data: [], error: null };
  const episodes = (seasonEpisodes ?? []).map((episode: any) => ({
    id: episode.id,
    episode_number: episode.episode_number,
    title: episode.title,
    duration_seconds: episode.duration_seconds,
    thumbnail_url: episode.thumbnail_url,
    available: Array.isArray(episode.video_assets)
      ? episode.video_assets.some((asset: { is_available: boolean }) => asset.is_available)
      : false,
  }));

  return (
    <HomeClient
      series={series}
      seasons={seasons ?? []}
      episodes={episodes}
      episodeLoadError={Boolean(seasonsError || episodesError)}
      episodeSetupRequired={
        seasonsError === "supabase_not_configured" ||
        episodesError === "supabase_not_configured"
      }
    />
  );
}
