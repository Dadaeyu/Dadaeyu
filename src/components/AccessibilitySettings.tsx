"use client";

import { useEffect, useRef } from "react";
import { BookOpenCheck, Minus, Plus, X } from "lucide-react";
import { useAccessibility, FONT_SCALE_MIN, FONT_SCALE_MAX } from "@/context/AccessibilityContext";
import { useOptionalAuth } from "@/context/AuthContext";
import AccessibilityAccountSaveHint from "@/components/AccessibilityAccountSaveHint";
import { SwitchTrack } from "@/components/ui/Switch";

const settingsConfig = [
  {
    key: "readAloud" as const,
    label: "음성 읽어주기",
    description: "글·카드에 마우스를 올리거나 누르면 읽습니다",
    toggle: "toggleReadAloud" as const
  },
  {
    key: "highContrast" as const,
    label: "고대비",
    description: "글자·테두리·면 구분을 더 또렷하게",
    toggle: "toggleHighContrast" as const
  },
  {
    key: "darkMode" as const,
    label: "다크모드",
    description: "어두운 테마",
    toggle: "toggleDarkMode" as const
  }
];

interface Props {
  onClose: () => void;
}

export default function AccessibilitySettings({ onClose }: Props) {
  const {
    readAloud,
    highContrast,
    darkMode,
    easyMode,
    fontScale,
    toggleReadAloud,
    toggleHighContrast,
    toggleDarkMode,
    toggleEasyMode,
    increaseFontScale,
    decreaseFontScale,
    speakNext,
    canSpeakNext,
    accountSaveStatus,
    retryAccountSave
  } = useAccessibility();
  const auth = useOptionalAuth();
  const loggedIn = Boolean(auth?.user);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest("[data-a11y-trigger]")) return;
      onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [onClose]);

  const values = { readAloud, highContrast, darkMode };
  const toggles = {
    toggleReadAloud,
    toggleHighContrast,
    toggleDarkMode
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="화면 설정"
      data-a11y-chrome
      className="bg-elevated shadow-sheet animate-rise absolute top-full right-3 z-50 mt-1 max-h-[calc(100dvh-5.5rem)] w-[22rem] max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-3xl p-2"
    >
      <div className="flex items-center justify-between gap-2 pt-1 pr-1 pb-1 pl-3">
        <p className="text-heading text-ink">화면 설정</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="화면 설정 닫기"
          className="pressable text-steel hover:bg-surface hover:text-ink focus-visible:ring-ring inline-flex size-11 items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:outline-none"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {loggedIn ? (
        <div className="px-2 pb-1">
          <AccessibilityAccountSaveHint
            status={accountSaveStatus}
            loggedIn
            saving={accountSaveStatus === "saving"}
            onRetry={retryAccountSave}
          />
        </div>
      ) : null}

      {/* 쉬운 화면 — 가장 큰 전환이라 맨 위 틴트 타일 */}
      <button
        type="button"
        onClick={toggleEasyMode}
        className={`pressable focus-visible:ring-ring flex min-h-[4.5rem] w-full items-center gap-3 rounded-2xl px-3 py-3 text-left focus-visible:ring-2 focus-visible:outline-none ${
          easyMode
            ? "bg-accent-soft text-accent-soft-foreground"
            : "bg-surface text-ink hover:bg-elevated-pressed"
        }`}
        aria-pressed={easyMode}
        aria-label="쉬운 화면"
      >
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-xl ${
            easyMode ? "bg-accent text-accent-foreground" : "bg-elevated text-accent"
          }`}
          aria-hidden="true"
        >
          <BookOpenCheck className="h-6 w-6" strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-subheading block">
            {easyMode ? "쉬운 화면 사용 중" : "쉬운 화면"}
          </span>
          <span className={`text-label block break-keep ${easyMode ? "" : "text-steel"}`}>
            {easyMode ? "누르면 기본 화면으로 돌아가요" : "글자와 버튼을 크게 보여줘요"}
          </span>
        </span>
        <SwitchTrack checked={easyMode} />
      </button>

      <div className="mt-1">
        {settingsConfig.map(({ key, label, description, toggle }) => (
          <button
            key={key}
            type="button"
            onClick={toggles[toggle]}
            className="pressable-row hover:bg-surface focus-visible:ring-ring flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 focus-visible:ring-2 focus-visible:outline-none"
            aria-pressed={values[key]}
          >
            <div className="min-w-0 text-left">
              <p className="text-subheading text-ink break-keep">{label}</p>
              <p className="text-label text-stone break-keep">{description}</p>
            </div>
            <SwitchTrack checked={values[key]} />
          </button>
        ))}

        {readAloud ? (
          <div className="px-1 py-1">
            <button
              type="button"
              data-a11y-speak-next
              onClick={speakNext}
              disabled={!canSpeakNext}
              className="bg-surface text-ink hover:bg-elevated-pressed pressable disabled:text-stone w-full rounded-2xl px-3 py-3 text-left disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="text-subheading block">다음 내용 읽기</span>
              <span className="text-label text-stone mt-0.5 block">
                방금 읽은 칸의 다음 글을 이어서 듣습니다
              </span>
            </button>
          </div>
        ) : null}

        <div className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2.5">
          <div className="min-w-0 text-left">
            <p className="text-subheading text-ink break-keep">글자 크기</p>
            <p className="text-label text-stone break-keep">글자를 크게 또는 작게</p>
          </div>
          <div className="bg-surface flex shrink-0 items-center gap-0.5 rounded-2xl p-1">
            <button
              type="button"
              onClick={decreaseFontScale}
              disabled={fontScale <= FONT_SCALE_MIN}
              className="bg-elevated text-ink pressable flex h-11 w-11 items-center justify-center rounded-xl text-lg font-bold disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="글자 작게"
            >
              <Minus className="size-5" aria-hidden="true" />
            </button>
            <span className="text-subheading text-ink tabular w-14 text-center" aria-live="polite">
              {fontScale}%
            </span>
            <button
              type="button"
              onClick={increaseFontScale}
              disabled={fontScale >= FONT_SCALE_MAX}
              className="bg-elevated text-ink pressable flex h-11 w-11 items-center justify-center rounded-xl text-lg font-bold disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="글자 크게"
            >
              <Plus className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
