"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Settings } from "lucide-react";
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
      className={cn(
        "bg-background/90 sticky top-0 border-b backdrop-blur-md transition-[border-color] duration-200",
        // 접근성 팝오버가 열려 있으면 지도 플로팅 버튼 등 본문 레이어보다 위로
        showAccessibility ? "z-[70]" : "z-40",
        scrolled ? "border-hairline" : "border-transparent"
      )}
    >
      <div className="relative mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 md:px-6 lg:gap-4">
        <Logo />
        <DesktopNav />
        <div className="relative z-10 ml-auto flex shrink-0 items-center gap-1">
          {auth?.user ? (
            <>
              <Link
                href="/mypage"
                className="text-steel hover:bg-surface hover:text-ink hidden min-h-11 items-center gap-2 rounded-full pr-3 pl-1 text-sm whitespace-nowrap transition-colors md:inline-flex"
                aria-label="마이페이지"
              >
                <span className="border-hairline bg-surface inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border">
                  {auth.member?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={auth.member.avatar_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-ink text-xs font-bold">
                      {(auth.member?.nickname ?? "회").slice(0, 1)}
                    </span>
                  )}
                </span>
                <span className="text-ink hidden max-w-[8rem] truncate font-semibold lg:inline">
                  {auth.member?.nickname ?? "회원"}
                </span>
              </Link>
              {/* 모바일 로그아웃은 마이페이지 > 설정 > 계정에 있다 — 헤더는 가볍게 유지 */}
              <Button
                variant="ghost"
                size="sm"
                className="text-steel hover:text-ink hidden rounded-full px-3 font-medium md:inline-flex"
                disabled={loggingOut}
                onClick={handleLogout}
                aria-label="로그아웃"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {loggingOut ? "로그아웃 중…" : "로그아웃"}
              </Button>
            </>
          ) : (
            !isAuthPage && (
              <Link
                href={`/login?next=${encodeURIComponent(pathname)}`}
                className="border-hairline text-ink hover:bg-surface focus-visible:ring-ring inline-flex h-9 items-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]"
              >
                로그인
              </Link>
            )
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowAccessibility((v) => !v)}
            aria-label="접근성 설정"
            aria-expanded={showAccessibility}
            className={cn(
              "size-11 shrink-0 rounded-full",
              showAccessibility
                ? "bg-accent-soft text-accent-soft-foreground"
                : "text-steel hover:text-ink"
            )}
          >
            <Settings className="size-[22px]" aria-hidden="true" />
          </Button>
        </div>
        {showAccessibility && <AccessibilitySettings onClose={() => setShowAccessibility(false)} />}
      </div>
    </header>
  );
}
