"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { Menu, X } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "الرئيسية" },
  { href: "/from", label: "المسلسل" },
  { href: "/continue-watching", label: "إكمال المشاهدة" },
];

export function Navbar() {
  const pathname = usePathname();
  return <NavbarContent key={pathname} pathname={pathname} />;
}

function NavbarContent({ pathname }: { pathname: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (active && !error) setSession(data.session);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setLogoutError("تعذر تسجيل الخروج. حاول مرة أخرى.");
        return;
      }
      setLogoutError("");
      setOpen(false);
      setSession(null);
      router.push("/");
    } catch {
      setLogoutError("تعذر تسجيل الخروج. تحقق من اتصالك وحاول مرة أخرى.");
    }
  };

  const navLink = (href: string, label: string, mobile = false) => {
    const active =
      href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        onClick={() => setOpen(false)}
        className={cn(
          "transition-colors",
          mobile ? "block rounded-xl px-4 py-3" : "relative px-1 py-2",
          active
            ? "bg-hsn-red-dim text-white md:bg-transparent md:text-hsn-amber"
            : "text-hsn-text-dim hover:bg-white/5 hover:text-white md:hover:bg-transparent",
        )}
      >
        {label}
        {active && !mobile ? (
          <span className="absolute inset-x-0 -bottom-[1.05rem] h-0.5 rounded-full bg-hsn-amber" />
        ) : null}
      </Link>
    );
  };

  return (
    <nav
      dir="rtl"
      aria-label="التنقل الرئيسي"
      className="sticky top-0 z-50 border-b border-white/10 bg-[#080d13] text-white"
    >
      <div className="container mx-auto flex h-16 max-w-[1680px] items-center justify-between px-4 sm:px-6 2xl:h-20">
        <Link href="/" aria-label="HSN - الرئيسية" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-hsn-red to-[#70202a] text-xs font-black tracking-tight shadow-lg shadow-red-950/30">
            HSN
          </span>
          <span className="text-lg font-bold tracking-[0.16em] text-white">HSN</span>
        </Link>

        <div className="hidden items-center gap-8 text-sm font-medium md:flex">
          {NAV_LINKS.map((link) => navLink(link.href, link.label))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {session ? (
            <>
              <Link
                href="/profile"
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-hsn-text-dim transition-colors hover:border-white/25 hover:text-white"
              >
                حسابي
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full bg-white/5 px-4 py-2 text-sm text-white transition-colors hover:bg-white/10"
              >
                تسجيل الخروج
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-full border border-hsn-amber/45 bg-hsn-amber/10 px-5 py-2 text-sm font-semibold text-hsn-amber transition-colors hover:bg-hsn-amber hover:text-hsn-black"
            >
              تسجيل الدخول
            </Link>
          )}
          {logoutError ? (
            <p role="alert" className="text-xs text-red-300">
              {logoutError}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-hsn-text-dim transition-colors hover:bg-white/5 hover:text-white md:hidden"
          onClick={() => setOpen((current) => !current)}
          aria-label={open ? "إغلاق القائمة" : "فتح القائمة"}
          aria-expanded={open}
          aria-controls="mobile-navigation"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open ? (
        <div
          id="mobile-navigation"
          className="border-t border-white/10 bg-[#080d13] px-4 py-3 md:hidden"
        >
          <div className="container mx-auto max-w-7xl space-y-1">
            {NAV_LINKS.map((link) => navLink(link.href, link.label, true))}
            {session ? (
              <>
                {navLink("/profile", "حسابي", true)}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full rounded-xl px-4 py-3 text-right text-hsn-text-dim transition-colors hover:bg-white/5 hover:text-white"
                >
                  تسجيل الخروج
                </button>
              </>
            ) : (
              navLink("/login", "تسجيل الدخول", true)
            )}
            {logoutError ? (
              <p role="alert" className="px-4 py-2 text-sm text-red-300">
                {logoutError}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </nav>
  );
}

export default Navbar;
