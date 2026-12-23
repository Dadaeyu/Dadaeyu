"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Accessibility, LogOut } from "lucide-react";
import { DesktopNav } from "./Navigation";
import Logo from "../Logo";
import { cn } from "../ui/utils";
import AccessibilitySettings from "../AccessibilitySettings";
import { Button } from "../ui/Button";
import { useAccessibility } from "@/context/AccessibilityContext";
import { useOptionalAuth } from "@/context/AuthContext";

// 본문에 자체 로그인/가입 흐름이 있는 화면 — 헤더의 "로그인" 버튼은 중복이라 숨긴다.
const AUTH_PATHS = ["/login", "/signup", "/forgot-password", "/auth"];

/** 스크롤이 시작되면 헤더 하단에 hairline 을 그린다(맨 위에서는 경계 없이). */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return scrolled;
}

export default function Header() {
  const scrolled = useScrolled();
  const [showAccessibility, setShowAccessibility] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const auth = useOptionalAuth();
  const pathname = usePathname();
  const router = useRouter();
  const { easyMode } = useAccessibility();

  const handleLogout = async () => {
    if (!auth?.signOut || loggingOut) return;
    setLoggingOut(true);
    try {
      await auth.signOut();
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  if (pathname === "/" && easyMode) return null;

  const isAuthPage = AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));

  return (
    <header
      style={{ viewTransitionName: "app-header" }}
      className={cn(
        "bg-card/90 sticky top-0 border-b backdrop-blur-xl transition-[border-color] duration-200",
        // 접근성 팝오버가 열려 있으면 지도 플로팅 버튼 등 본문 레이어보다 위로
        showAccessibility ? "z-[70]" : "z-40",
        scrolled ? "border-hairline-soft" : "border-transparent"
      )}
    >
      <div className="relative mx-auto flex h-14 max-w-[75rem] items-center gap-2 px-4 md:h-16 md:px-6 lg:gap-4">
        <Logo />
        <DesktopNav />
        <div className="relative z-10 ml-auto flex shrink-0 items-center gap-1">
          {auth?.user ? (
            <>
              <Link
                href="/mypage"
                className="text-steel hover:bg-elevated hover:text-ink focus-visible:ring-ring hidden min-h-11 items-center gap-2 rounded-full pr-2.5 pl-1 text-[length:min(0.875rem,15px)] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none md:inline-flex"
                aria-label="마이페이지"
              >
                <span className="bg-accent-soft text-accent-soft-foreground inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full">
                  {auth.member?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={auth.member.avatar_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[length:min(0.75rem,13px)] font-bold">
                      {(auth.member?.nickname ?? "회").slice(0, 1)}
                    </span>
                  )}
                </span>
                <span className="text-ink hidden max-w-[6.5rem] truncate font-semibold lg:inline">
                  {auth.member?.nickname ?? "회원"}
                </span>
              </Link>
              {/* 모바일 로그아웃은 마이페이지 > 설정 > 계정에 있다 — 헤더는 가볍게 유지 */}
              <Button
                variant="ghost"
                size="sm"
                className="text-steel hover:text-ink hover:bg-elevated hidden rounded-full px-2.5 text-[length:min(0.875rem,15px)] font-medium whitespace-nowrap md:inline-flex"
                disabled={loggingOut}
                onClick={handleLogout}
                aria-label="로그아웃"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">{loggingOut ? "로그아웃 중…" : "로그아웃"}</span>
              </Button>
            </>
          ) : (
            !isAuthPage && (
              <Link
                href={`/login?next=${encodeURIComponent(pathname)}`}
                className="text-ink hover:bg-elevated pressable focus-visible:ring-ring text-subheading inline-flex h-11 items-center rounded-xl px-3 whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
              >
                로그인
              </Link>
            )
          )}
          <Button
            variant="ghost"
            size="sm"
            data-a11y-trigger
            onClick={() => setShowAccessibility((v) => !v)}
            aria-label="화면 설정"
            aria-expanded={showAccessibility}
            className={cn(
              "pressable h-auto min-h-11 shrink-0 flex-col gap-0.5 rounded-xl px-2 py-1.5 sm:min-h-12",
              showAccessibility
                ? "bg-brand-50 text-brand-800"
                : "text-steel hover:text-ink hover:bg-surface"
            )}
          >
            <Accessibility className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            <span className="text-[length:min(0.75rem,13px)] leading-none font-semibold whitespace-nowrap">
              화면 설정
            </span>
          </Button>
        </div>
        {showAccessibility && <AccessibilitySettings onClose={() => setShowAccessibility(false)} />}
      </div>
    </header>
  );
}
