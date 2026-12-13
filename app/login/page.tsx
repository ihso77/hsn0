"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, Lock, MonitorPlay } from "lucide-react";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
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
      const { error: err } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (err) {
        setError(err.message || "فشل تسجيل الدخول");
        return;
      }
      const redirectTo =
        new URLSearchParams(window.location.search).get("redirectTo") || "/";
      router.push(redirectTo);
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
          <CardTitle className="mt-6">تسجيل الدخول</CardTitle>
          <CardDescription>
            أهلاً بعودتك إلى منصة HSN. سجل دخولك لمتابعة مشاهدة FROM.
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
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-lg border border-hsn-border bg-hsn-black text-white focus:outline-none focus:border-hsn-red transition-colors placeholder-hsn-text-dim"
                  placeholder="••••••••"
                />
              </div>
            </div>
            <Button type="submit" className="w-full bg-hsn-red py-3 text-lg font-semibold" disabled={loading}>
              {loading ? "جاري الدخول…" : "تسجيل الدخول"}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <p className="text-sm text-hsn-text-dim">
            ليس لديك حساب؟{" "}
            <Link href="/register" className="text-hsn-red hover:underline font-medium">
              إنشاء حساب جديد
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
