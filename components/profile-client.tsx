"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { User, Mail, LogOut } from "lucide-react";
import Link from "next/link";

interface ProfileClientProps {
  profile: any;
  user: any;
}

export function ProfileClient({ profile, user }: ProfileClientProps) {
  const router = useRouter();
  const supabase = createBrowserSupabaseClient();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? user.email ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    if (!supabase) {
      setMessage("Supabase غير مُكوَّن");
      setSaving(false);
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: user.id, display_name: displayName }, { onConflict: "id" });
    if (error) {
      setMessage("فشل تحديث الملف الشخصي");
    } else {
      setMessage("تم تحديث الملف الشخصي");
    }
    setSaving(false);
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-hsn-black">
      <div className="container mx-auto px-6 py-12 max-w-2xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white">الملف الشخصي</h1>
            <p className="text-hsn-text-dim">إدارة حسابك ومعلوماتك على منصة HSN.</p>
          </div>
        </div>

        <Card className="glass-panel shadow-xl">
          <CardHeader>
            <CardTitle>معلومات الحساب</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-hsn-text-dim">الاسم العرضي</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-hsn-border bg-hsn-black text-white focus:outline-none focus:border-hsn-red transition-colors"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-hsn-text-dim">البريد الإلكتروني</label>
                <input
                  type="email"
                  value={user.email}
                  readOnly
                  className="w-full px-4 py-3 rounded-lg border border-hsn-border bg-hsn-surface/50 text-hsn-text-dim"
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full bg-hsn-red">
                {saving ? "جاري الحفظ…" : "حفظ التغييرات"}
              </Button>
              {message && (
                <p className={`text-sm ${message.includes("تم") ? "text-hsn-red" : "text-red-400"}`}>
                  {message}
                </p>
              )}
            </form>

            <div className="pt-4 border-t border-hsn-border">
              <div className="flex items-center gap-4 text-sm">
                <div className="flex-shrink-0 h-10 w-10 rounded-full bg-hsn-surface flex items-center justify-center">
                  <User size={22} className="text-hsn-text-dim" />
                </div>
                <div>
                  <p className="text-white font-medium">{user.email}</p>
                  <p className="text-xs text-hsn-gray">المعرف: {user.id}</p>
                </div>
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex items-center gap-4">
            <Link href="/continue-watching" className="text-sm text-hsn-text-dim hover:text-white transition-colors flex items-center gap-2">
              <LogOut size={16} /> استمرار المشاهدة
            </Link>
            <button onClick={handleLogout} className="text-sm text-hsn-text-dim hover:text-red-400 transition-colors flex items-center gap-2">
              <LogOut size={16} /> تسجيل الخروج
            </button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

export default ProfileClient;
