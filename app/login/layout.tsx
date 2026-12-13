import { Suspense, type ReactNode } from "react";

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-hsn-black flex items-center justify-center text-white">
          جاري تحميل صفحة تسجيل الدخول…
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
