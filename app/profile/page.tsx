import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/profile-client";

export const instant = false;

export default async function ProfilePage() {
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
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return <ProfileClient profile={profile} user={user} />;
}
