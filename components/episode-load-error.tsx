interface EpisodeLoadErrorProps {
  seasonNumber: number;
  compact?: boolean;
  setupRequired?: boolean;
}

export function EpisodeLoadError({
  seasonNumber,
  compact = false,
  setupRequired = false,
}: EpisodeLoadErrorProps) {
  return (
    <div
      role="alert"
      className={`cinema-panel rounded-2xl ${
        compact ? "p-5" : "px-6 py-10 text-center sm:px-10"
      }`}
    >
      <h2 className="text-lg font-semibold text-white">
        تعذر تحميل حلقات الموسم {seasonNumber}
      </h2>
      <p className="mt-2 text-sm leading-7 text-hsn-text-dim">
        {setupRequired
          ? "لم يتم إعداد اتصال قاعدة البيانات لخدمة الحلقات. راجع NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY و SUPABASE_SERVICE_ROLE_KEY في إعدادات النشر."
          : "لم يستجب خادم البيانات. تحقق من اتصال الإنترنت ثم أعد المحاولة."}
      </p>
      <a
        href={`/from/season/${seasonNumber}`}
        className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:border-hsn-amber/40 hover:text-hsn-amber"
      >
        إعادة المحاولة
      </a>
    </div>
  );
}
