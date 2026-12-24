import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./fonts/pretendard.css";
import "./globals.css";
import RootShell from "@/components/RootShell";
import { PwaRegistration } from "@/components/pwa/PwaRegistration";
import { A11Y_STORAGE_KEY } from "@/lib/accessibility";
import { getSiteUrl } from "@/lib/siteUrl";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  applicationName: "다대유",
  title: {
    default: "다대유 - 대전 무장애 여행",
    template: "%s | 다대유"
  },
  description:
    "휠체어·유모차·어르신까지 편하게 다녀오는 대전 무장애 여행 가이드. 신호등 무장애 지도, 전동휠체어 충전기, AI 코스를 제공합니다.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "다대유",
    title: "다대유 - 대전 무장애 여행",
    description:
      "휠체어·유모차·어르신까지 편하게 다녀오는 대전 무장애 여행 가이드. 신호등 무장애 지도, 전동휠체어 충전기, AI 코스를 제공합니다."
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "다대유"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0c0d" }
  ]
};

const a11yInitScript = `
(function () {
  try {
    var raw = localStorage.getItem(${JSON.stringify(A11Y_STORAGE_KEY)});
    if (!raw) return;
    var s = JSON.parse(raw);
    var el = document.documentElement;
    if (s.darkMode) el.classList.add("dark");
    if (s.highContrast) el.classList.add("high-contrast");
    if (s.easyMode) el.classList.add("easy-mode");
    if (s.fontScale) el.style.setProperty("--a11y-scale", String(s.fontScale / 100));
  } catch (e) {}
})();
`;

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body>
        <Script
          id="a11y-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: a11yInitScript }}
        />
        <PwaRegistration />
        <RootShell>{children}</RootShell>
      </body>
    </html>
  );
}
