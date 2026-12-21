"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  getGuestWelcomeTodayKey,
  GUEST_WELCOME_SESSION_STORAGE_KEY,
  GUEST_WELCOME_SNOOZE_STORAGE_KEY,
  isGuestWelcomeEligiblePath,
  isGuestWelcomeSnoozedToday,
  shouldShowGuestWelcome
} from "@/lib/auth/guestWelcome";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Mascot } from "@/components/ui/Mascot";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";

const MEMBER_BENEFITS: { icon: SymbolIconName; label: string }[] = [
  { icon: "heart", label: "마음에 든 장소와 코스 즐겨찾기" },
  { icon: "wheelchair", label: "나에게 필요한 이동 편의 조건 저장" },
  { icon: "memo", label: "코스 후기 작성과 내 여행 관리" }
];

export function GuestWelcomePrompt({ blocked = false }: { blocked?: boolean }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [dismissedForEntry, setDismissedForEntry] = useState(false);
  const [dismissedForSession, setDismissedForSession] = useState(false);
  const [snoozeResolved, setSnoozeResolved] = useState(false);
  const [snoozedToday, setSnoozedToday] = useState(false);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      let storedDate: string | null = null;
      let storedSessionDismissal: string | null = null;

      try {
        storedDate = window.localStorage.getItem(GUEST_WELCOME_SNOOZE_STORAGE_KEY);
      } catch {
        // 저장소를 사용할 수 없어도 로그인 안내는 정상적으로 표시한다.
      }

      try {
        storedSessionDismissal = window.sessionStorage.getItem(GUEST_WELCOME_SESSION_STORAGE_KEY);
      } catch {
        // 세션 저장소를 사용할 수 없어도 현재 진입 닫힘 상태로만 처리한다.
      }

      setSnoozedToday(isGuestWelcomeSnoozedToday(storedDate));
      setDismissedForSession(storedSessionDismissal === "1");
      setSnoozeResolved(true);
    }, 0);

    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      const shouldOpen = shouldShowGuestWelcome({
        authLoading: loading,
        hasUser: Boolean(user),
        eligiblePath: isGuestWelcomeEligiblePath(pathname),
        blockedByNotice: blocked,
        dismissedForEntry,
        dismissedForSession,
        snoozeResolved,
        snoozedToday
      });

      if (!shouldOpen) {
        setOpen(false);
        return;
      }

      setOpen(true);
    }, 0);

    return () => window.clearTimeout(timerId);
  }, [
    blocked,
    dismissedForEntry,
    dismissedForSession,
    loading,
    pathname,
    snoozeResolved,
    snoozedToday,
    user
  ]);

  // BottomSheet 는 onClose 가 바뀌면 포커스 처리를 다시 하므로 안정된 참조로 넘긴다.
  const closePrompt = useCallback(() => {
    setDismissedForEntry(true);
    setOpen(false);
  }, []);

  if (!open) return null;

  const nextPath = pathname || "/";
  const continueWithoutLogin = () => {
    try {
      window.sessionStorage.setItem(GUEST_WELCOME_SESSION_STORAGE_KEY, "1");
    } catch {
      // 세션 저장소를 사용할 수 없으면 현재 홈 진입에서만 닫는다.
    }

    setDismissedForSession(true);
    closePrompt();
  };
  const snoozePromptToday = () => {
    try {
      window.localStorage.setItem(GUEST_WELCOME_SNOOZE_STORAGE_KEY, getGuestWelcomeTodayKey());
    } catch {
      // 저장소를 사용할 수 없으면 현재 홈 진입에서만 닫는다.
    }

    setSnoozedToday(true);
    closePrompt();
  };

  return (
    <BottomSheet open={open} onClose={closePrompt} title="로그인 안내" hideTitle maxHeight="94dvh">
      <div>
        <div className="flex flex-col items-center text-center">
          <Mascot size={112} float />
          <h2 id="guest-welcome-title" className="text-title text-ink mt-2 break-keep">
            다유와 함께 여행을 저장해요
          </h2>
          <p id="guest-welcome-description" className="text-body text-steel mt-1.5 break-keep">
            로그인하면 마음에 든 장소와 코스를 모아 두고, 다음 방문 계획도 이어서 볼 수 있어요.
          </p>
        </div>

        <ul className="bg-surface mt-5 space-y-0.5 rounded-2xl p-2" aria-label="회원 이용 혜택">
          {MEMBER_BENEFITS.map(({ icon, label }) => (
            <li
              key={label}
              className="text-subheading text-ink flex min-h-12 items-center gap-3 px-2 py-1"
            >
              <SymbolIcon name={icon} size={32} />
              {label}
            </li>
          ))}
        </ul>

        <div className="mt-5 grid gap-2">
          <Button asChild variant="accent" size="xl">
            <Link href={`/login?next=${encodeURIComponent(nextPath)}`} onClick={closePrompt}>
              로그인
            </Link>
          </Button>
          <Button asChild variant="tonal" size="xl" className="font-semibold">
            <Link href={`/signup?next=${encodeURIComponent(nextPath)}`} onClick={closePrompt}>
              회원가입
            </Link>
          </Button>
        </div>

        <div className="mt-2 flex items-center justify-center pb-[env(safe-area-inset-bottom)]">
          <button
            type="button"
            onClick={continueWithoutLogin}
            className="text-label text-steel hover:text-ink focus-visible:ring-ring min-h-11 rounded-xl px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            로그인 없이 둘러보기
          </button>
          <span className="bg-hairline h-3 w-px" aria-hidden="true" />
          <button
            type="button"
            onClick={snoozePromptToday}
            className="text-label text-steel hover:text-ink focus-visible:ring-ring min-h-11 rounded-xl px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            오늘 하루 안 보기
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
