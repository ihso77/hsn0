import Image from "next/image";
import { CheckCircle2, Clock3, Play } from "lucide-react";
import { formatDuration } from "@/lib/utils";

interface EpisodeCardProps {
  episode: {
    episode_number: number;
    title?: string | null;
    duration_seconds?: number | null;
    thumbnail_url?: string | null;
    id: string;
  };
  progress?: { position_seconds: number; duration_seconds: number; completed: boolean };
  available?: boolean;
}

export function EpisodeCard({
  episode,
  progress,
  available = true,
}: EpisodeCardProps) {
  const pct = progress?.duration_seconds
    ? Math.min(100, Math.round((progress.position_seconds / progress.duration_seconds) * 100))
    : 0;
  const completed = progress?.completed || false;
  const durationText = episode.duration_seconds
    ? formatDuration(episode.duration_seconds)
    : null;
  const epTitle = episode.title || `الحلقة ${episode.episode_number}`;
  const artVariant = ((episode.episode_number - 1) % 5) + 1;

  return (
    <article className="episode-card">
      <div className="tv-aspect-video relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-hsn-charcoal shadow-lg shadow-black/25">
        {episode.thumbnail_url ? (
          <Image
            src={episode.thumbnail_url}
            alt=""
            fill
            sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 320px"
            className="object-cover"
          />
        ) : (
          <div
            className={`episode-still episode-still-${artVariant} absolute inset-0`}
            aria-hidden="true"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/5" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <span className="rounded-full border border-white/20 bg-black/70 px-3 py-1 text-[10px] font-semibold tracking-widest text-white/85">
            FROM / 04
          </span>
          {completed ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-hsn-red px-2.5 py-1 text-[10px] font-bold text-white">
              <CheckCircle2 size={12} /> مكتملة
            </span>
          ) : null}
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/35 bg-black/65 text-white">
            <Play size={18} fill="currentColor" />
          </span>
        </div>
        {!available ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/55">
            <span className="rounded-full border border-white/20 bg-black/65 px-4 py-2 text-xs font-semibold text-white/85">
              غير متاحة حالياً
            </span>
          </div>
        ) : null}
        {progress && pct > 0 ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/15">
            <div className="h-full bg-hsn-red" style={{ width: `${pct}%` }} />
          </div>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
          <div>
            <p className="mb-1 text-[10px] font-semibold tracking-[0.2em] text-hsn-amber">
              الحلقة {String(episode.episode_number).padStart(2, "0")}
            </p>
            <h3 className="line-clamp-1 text-lg font-bold text-white">{epTitle}</h3>
          </div>
          {durationText ? (
            <span className="mb-0.5 inline-flex shrink-0 items-center gap-1 text-xs text-white/70">
              <Clock3 size={13} />
              {durationText}
            </span>
          ) : null}
        </div>
      </div>
      <p className="mt-3 text-xs text-hsn-text-dim">
        {available ? "متاحة للمشاهدة" : "ستتوفر قريباً"}
      </p>
    </article>
  );
}
