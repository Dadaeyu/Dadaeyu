"use client";

import { PageTransition } from "@/components/PageTransition";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MobileNav } from "./layout/Navigation";
import Header from "./layout/Header";
import { AccessibilityProvider } from "@/context/AccessibilityContext";
import { AstryxProvider } from "@/components/ui/AstryxProvider";
import { AuthProvider } from "@/context/AuthContext";
import { prefetchFilterOptions } from "@/lib/filterOptions";
import NoticeModal, {
  getTodayKey,
  snoozeStorageKey,
  type ActiveNotice
} from "@/components/NoticeModal";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { DATA_BASIS_NOTICE, SUPPORT_EMAIL } from "@/lib/legal/policyContent";
import { NavigationProgress } from "@/components/NavigationProgress";
import { HomeBackExitGuard } from "@/components/HomeBackExitGuard";
import { GuestWelcomePrompt } from "@/components/auth/GuestWelcomePrompt";
import { isPublicLegalPath, shouldShowGlobalLegalFooter } from "@/lib/legal/legalRoutes";
import { cn } from "@/components/ui/utils";

function isSnoozedToday(noticeId: number): boolean {
  try {
    const snooze = localStorage.getItem(snoozeStorageKey(noticeId));
    return !!snooze && snooze === getTodayKey();
  } catch {
    return false;
  }
}

export default function RootShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHomePage = pathname === "/";
  const isLegalPage = isPublicLegalPath(pathname);
  const showGlobalLegalFooter = shouldShowGlobalLegalFooter(pathname);
  const [queue, setQueue] = useState<ActiveNotice[]>([]);
  const [noticeResolvedPath, setNoticeResolvedPath] = useState<string | null>(null);

  // 브라우저 첫 진입 시 지도 필터 옵션(접근성/테마)을 미리 받아 전역 캐시에 저장.
  useEffect(() => {
    prefetchFilterOptions();
  }, []);

  useEffect(() => {
    if (!isHomePage) {
      queueMicrotask(() => {
        setQueue([]);
        setNoticeResolvedPath(pathname);
      });
      return;
    }

    let cancelled = false;

    fetch("/api/notices/active")
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json().catch(() => null)) as { notices?: ActiveNotice[] } | null;
      })
      .then((json) => {
        if (cancelled) return;
        const notices = json?.notices ?? [];
        setQueue(
          notices.filter((notice) => isDisplayableNotice(notice) && !isSnoozedToday(notice.id))
        );
        setNoticeResolvedPath(pathname);
      })
      .catch(() => {
        if (!cancelled) setNoticeResolvedPath(pathname);
      });

    return () => {
      cancelled = true;
    };
  }, [isHomePage, pathname]);

  const currentNotice = queue[0] ?? null;

  return (
    <AuthProvider>
      <AccessibilityProvider>
        <AstryxProvider>
          <div className="bg-canvas flex min-h-dvh flex-col">
            <NavigationProgress />
            <HomeBackExitGuard />
            <a
              href="#main"
              className="focus:bg-accent focus:text-accent-foreground sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:px-4 focus:py-2 focus:font-semibold"
            >
              본문 바로가기
            </a>

            <Header />

            <main
              id="main"
              className={cn(
                "flex-1 px-4 pt-3 md:px-6 md:pt-6 md:pb-6",
                isLegalPage ? "pb-8" : "pb-[calc(6rem+env(safe-area-inset-bottom))]"
              )}
            >
              <div className="mx-auto max-w-7xl">
                <PageTransition>{children}</PageTransition>
              </div>
            </main>

            {showGlobalLegalFooter && (
              <footer className="bg-canvas px-4 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6 md:pb-8">
                <div className="mx-auto flex max-w-7xl flex-col items-center gap-1.5 text-center">
                  <p className="text-caption text-stone">다대유 · 대전 무장애 여행</p>
                  <LegalLinks />
                  <p className="text-caption text-stone mt-0.5 break-keep">{DATA_BASIS_NOTICE}</p>
                  <p className="text-caption text-stone">
                    문의 · 오류 제보:{" "}
                    <a
                      href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("다대유 문의 및 오류 제보")}`}
                      className="hover:text-ink underline underline-offset-4 transition-colors"
                    >
                      {SUPPORT_EMAIL}
                    </a>
                  </p>
                </div>
              </footer>
            )}

            {!isLegalPage && <MobileNav />}
          </div>

          {isHomePage && currentNotice && (
            <NoticeModal
              key={currentNotice.id}
              notice={currentNotice}
              onClose={({ snoozeToday }) => {
                if (snoozeToday) {
                  try {
                    localStorage.setItem(snoozeStorageKey(currentNotice.id), getTodayKey());
                  } catch {
                    // ignore storage errors
                  }
                }
                setQueue((prev) => prev.slice(1));
              }}
            />
          )}

          <GuestWelcomePrompt
            key={pathname}
            blocked={isHomePage && (noticeResolvedPath !== pathname || Boolean(currentNotice))}
          />
        </AstryxProvider>
      </AccessibilityProvider>
    </AuthProvider>
  );
}

function isDisplayableNotice(notice: ActiveNotice) {
  const content = notice.content.replace(/\s+/g, " ").trim();
  if (content.length < 10) return false;
  return !/^(테스트|test|히히)/iu.test(content);
}
