"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Heart, Route, X } from "lucide-react";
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
import { LogoMark } from "@/components/Logo";

export function GuestWelcomePrompt({ blocked = false }: { blocked?: boolean }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [dismissedForEntry, setDismissedForEntry] = useState(false);
  const [dismissedForSession, setDismissedForSession] = useState(false);
  const [snoozeResolved, setSnoozeResolved] = useState(false);
  const [snoozedToday, setSnoozedToday] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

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

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [open]);

  if (!open) return null;

  const nextPath = pathname || "/";
  const closePrompt = () => {
    setDismissedForEntry(true);
    setOpen(false);
  };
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
    <dialog
      ref={dialogRef}
      aria-labelledby="guest-welcome-title"
      aria-describedby="guest-welcome-description"
      onCancel={(event) => {
        event.preventDefault();
        closePrompt();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closePrompt();
      }}
      className="backdrop:bg-ink/50 fixed inset-0 m-0 h-[100dvh] max-h-none w-screen max-w-none items-end justify-center bg-transparent p-0 open:flex sm:items-center sm:p-6"
    >
      <div
        className="bg-elevated shadow-sheet animate-rise relative w-full max-w-md rounded-t-3xl px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:px-6 sm:pt-6 sm:pb-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="bg-hairline mx-auto mb-4 h-[5px] w-9 rounded-full sm:hidden"
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={closePrompt}
          className="text-steel hover:bg-surface hover:text-ink focus-visible:ring-ring absolute top-3 right-3 grid h-11 w-11 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none sm:top-4 sm:right-4"
          aria-label="로그인 안내 닫기"
        >
          <X className="h-6 w-6" aria-hidden="true" />
        </button>

        <LogoMark className="h-12 w-12 rounded-2xl" />
        <h2 id="guest-welcome-title" className="text-title text-ink mt-4 pr-10 break-keep">
          여행을 저장하고 이어서 보세요
        </h2>
        <p id="guest-welcome-description" className="text-body text-steel mt-1.5 break-keep">
          로그인하면 마음에 든 장소와 코스를 저장하고, 다음 방문 계획도 이어서 볼 수 있어요.
        </p>

        <ul className="mt-5 space-y-1" aria-label="회원 이용 혜택">
          {[
            {
              Icon: Heart,
              label: "마음에 든 장소와 코스 즐겨찾기",
              tone: "bg-red-50 text-red-600 dark:bg-red-900/40 dark:text-red-300"
            },
            {
              Icon: Bookmark,
              label: "나에게 필요한 이동 편의 조건 저장",
              tone: "bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200"
            },
            {
              Icon: Route,
              label: "코스 후기 작성과 내 여행 관리",
              tone: "bg-navy-50 text-navy-600 dark:bg-navy-900/50 dark:text-navy-200"
            }
          ].map(({ Icon, label, tone }) => (
            <li key={label} className="text-subheading text-ink flex min-h-12 items-center gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              {label}
            </li>
          ))}
        </ul>

        <div className="mt-6 grid gap-2">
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

        <div className="mt-2 flex items-center justify-center">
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
    </dialog>
  );
}
