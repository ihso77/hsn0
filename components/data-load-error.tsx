interface DataLoadErrorProps {
  title: string;
  message: string;
  retryHref: string;
}

export function DataLoadError({
  title,
  message,
  retryHref,
}: DataLoadErrorProps) {
  return (
    <section className="container mx-auto flex min-h-[55vh] max-w-3xl items-center px-5 py-12 md:px-8">
      <div role="alert" className="cinema-panel w-full rounded-3xl p-8 text-center">
        <h1 className="text-xl font-bold text-white">{title}</h1>
        <p className="mt-3 text-sm leading-7 text-hsn-text-dim">{message}</p>
        <a
          href={retryHref}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:border-hsn-amber/40 hover:text-hsn-amber"
        >
          إعادة المحاولة
        </a>
      </div>
    </section>
  );
}
