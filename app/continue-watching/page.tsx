import { Suspense } from "react";
import { io } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ContinueWatchingClient } from "@/components/continue-watching-client";

export const instant = false;

export default function ContinueWatchingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-hsn-black flex items-center justify-center text-white">
          جاري تحميل سجل المشاهدة…
        </div>
      }
    >
      <ContinueWatchingContent />
    </Suspense>
  );
}

async function ContinueWatchingContent() {
  await io();

  const supabase = createServerSupabaseClient();
  if (!supabase) {
    return (
      <div className="min-h-screen bg-hsn-black flex items-center justify-center px-6">
        <div className="glass-panel p-8 rounded-2xl shadow-2xl border border-hsn-border">
          <h2 className="text-xl font-bold text-white mb-4">إعداد المنصة</h2>
          <p className="text-hsn-text-dim mb-6">
            لم يتم تكوين Supabase بعد. أضف متغيرات البيئة في ملف .env.local
            وأعد تشغيل الخادم.
          </p>
        </div>
      </div>
    );
  }
  const { data: { user } } = await supabase.auth.getUser();
  let initialProgress: any[] = [];
  if (user) {
    const { data, error } = await supabase
      .from("watch_progress")
      .select(`*, episodes!inner (*)`)
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false });
    if (error) {
      return (
        <div className="container mx-auto flex min-h-[65vh] max-w-3xl items-center px-6 py-16">
          <div role="alert" className="cinema-panel w-full rounded-3xl p-8 text-center">
            <h1 className="text-xl font-bold text-white">تعذر تحميل سجل المشاهدة</h1>
            <p className="mt-3 text-sm text-hsn-text-dim">تحقق من اتصالك ثم أعد المحاولة.</p>
          </div>
        </div>
      );
    }
    initialProgress = data ?? [];
  }

  return (
    <section className="container mx-auto min-h-[65vh] max-w-[1600px] px-5 py-10 md:px-8 md:py-14">
      <header className="mb-8">
        <p className="mb-2 text-xs font-bold tracking-[0.25em] text-hsn-amber">WATCH HISTORY</p>
        <h1 className="text-3xl font-bold text-white sm:text-4xl">إكمال المشاهدة</h1>
        <p className="mt-2 text-sm text-hsn-text-dim">تابع الحلقات من النقطة التي توقفت عندها.</p>
      </header>
      <ContinueWatchingClient
        initialProgress={initialProgress}
        isAuthenticated={Boolean(user)}
      />
    </section>
  );
}
