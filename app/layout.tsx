import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Navbar } from "@/components/navigation/navbar";
import { TvNavigation } from "@/components/tv-navigation";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3001");

export const metadata: Metadata = {
  title: "HSN — منصة بث سلسلة FROM",
  description: "منصة HSN لمشاهدة حلقات مسلسل FROM في أجواء سينمائية.",
  metadataBase: new URL(siteUrl),
  openGraph: {
    title: "HSN — FROM",
    description: "منصة بث سلسلة FROM",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className={`${inter.variable} font-sans antialiased`}>
      <body className="min-h-screen bg-hsn-black text-white">
        <Providers>
          <Navbar />
          <TvNavigation />
          <main id="main-content" className="min-h-[calc(100vh-4rem)]">
            {children}
          </main>
          <footer className="scene-separator border-t bg-hsn-black/70">
            <div className="container mx-auto flex flex-col gap-2 px-5 py-6 text-sm text-hsn-text-dim sm:flex-row sm:items-center sm:justify-between">
              <span className="font-semibold tracking-wide text-white">
                HSN <span className="text-hsn-amber">/</span> FROM
              </span>
              <span>كل طريق له نهاية… إلا طريق العودة إلى الغابة.</span>
              <Link href="/from/season/4" className="transition-colors hover:text-white">
                حلقات الموسم الرابع
              </Link>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
