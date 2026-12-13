export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[65vh] flex-col items-center justify-center gap-5 px-6 text-center"
    >
      <span className="loading-orbit h-12 w-12 rounded-full" aria-hidden="true" />
      <div>
        <p className="font-semibold text-white">نجهّز المشهد التالي</p>
        <p className="mt-1 text-sm text-hsn-text-dim">لحظات ونعود إلى الغابة…</p>
      </div>
    </div>
  );
}
