"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, Lock, User, MonitorPlay } from "lucide-react";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const supabase = createBrowserSupabaseClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    if (!supabase) {
      setError("لم يتم تكوين Supabase. راجع README لضبط متغيرات البيئة.");
      setLoading(false);
      return;
    }
    try {
      // Register and immediately sign in (no email confirmation).
      const { error: err, data } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName },
        },
      });
      if (err) {
        setError(err.message || "فشل إنشاء الحساب");
        return;
      }
      if (data?.session) {
        router.push("/profile");
        router.refresh();
        return;
      }
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInErr) {
        setError(signInErr.message || "تم إنشاء الحساب لكن فشل تسجيل الدخول التلقائي");
        return;
      }
      router.push("/profile");
      router.refresh();
    } catch {
      setError("تعذر الاتصال بخدمة الحسابات. تحقق من الإنترنت وحاول مجدداً.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center bg-hsn-black px-4 py-10">
      <Card className="w-full max-w-lg glass-panel">
        <CardHeader className="text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-hsn-red">
            <MonitorPlay size={20} className="text-white" />
          </div>
          <CardTitle className="mt-6">إنشاء حساب</CardTitle>
          <CardDescription>
            انضم إلى منصة HSN واستمتع بمشاهدة جميع حلقات FROM. لا يتطلب تأكيد البريد الإلكتروني.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-hsn-red/10 border border-hsn-red/30 text-sm text-hsn-red">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="display_name" className="text-sm font-medium text-hsn-text-dim">الاسم العرضي</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-hsn-gray h-5 w-5" />
                <input
                  id="display_name"
                  type="text"
                  required
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={cn(
                    "w-full pl-10 pr-4 py-3 rounded-lg border border-hsn-border bg-hsn-black text-white focus:outline-none focus:border-hsn-red transition-colors"
                  )}
                  placeholder="أحمد محمد"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium text-hsn-text-dim">البريد الإلكتروني</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-hsn-gray h-5 w-5" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn(
                    "w-full pl-10 pr-4 py-3 rounded-lg border border-hsn-border bg-hsn-black text-white focus:outline-none focus:border-hsn-red transition-colors placeholder-hsn-text-dim"
                  )}
                  placeholder="example@email.com"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium text-hsn-text-dim">كلمة المرور</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-hsn-gray h-5 w-5" />
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={cn(
                    "w-full pl-10 pr-4 py-3 rounded-lg border border-hsn-border bg-hsn-black text-white focus:outline-none focus:border-hsn-red transition-colors"
                  )}
                  placeholder="••••••••"
                  minLength={6}
                />
              </div>
              <p className="text-xs text-hsn-gray">6 أحرف على الأقل</p>
            </div>
            <Button type="submit" className="w-full bg-hsn-red py-3 text-lg font-semibold" disabled={loading}>
              {loading ? "جاري إنشاء الحساب…" : "إنشاء حساب والدخول"}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <p className="text-sm text-hsn-text-dim">
            لديك حساب بالفعل؟{" "}
            <Link href="/login" className="text-hsn-red hover:underline font-medium">
              تسجيل الدخول
            </Link>
          </p>
        </CardFooter>
      </Card>
      <p className="mt-6 text-center text-xs text-hsn-gray">
        HSN — منصة بث سلسلة FROM
      </p>
    </div>
  );
}
