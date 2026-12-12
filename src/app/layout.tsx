import type { Metadata, Viewport } from "next";
import { BottomNav } from "@/components/bottom-nav";
import { Feedback } from "@/components/feedback";
import { SiteHeader } from "@/components/site-header";
import { siteOrigin } from "@/lib/site-origin";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: siteOrigin(),
  title: { default: "胡闹厨房 Cook for Me｜今天吃什么？", template: "%s｜胡闹厨房 Cook for Me" },
  description: "选食材，搭菜单。跟着用量、火候和计时，一步步做好家常菜。",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#fffaf4", colorScheme: "light", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth">
      <body className="min-h-screen pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <a href="#main" className="sr-only z-[100] bg-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:p-3">跳至正文</a>
        <SiteHeader />
        <main id="main">{children}</main>
        <BottomNav />
        <Feedback />
      </body>
    </html>
  );
}
