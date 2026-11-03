"use client";

import { useAccessibility, FONT_SCALE_MIN, FONT_SCALE_MAX } from "@/context/AccessibilityContext";
import { useAuth } from "@/context/AuthContext";
import AccessibilityAccountSaveHint from "@/components/AccessibilityAccountSaveHint";
import { SwitchTrack } from "@/components/ui/Switch";

const TOGGLES = [
  {
    key: "readAloud" as const,
    label: "음성 읽어주기",
    description: "화면의 글·카드를 누르면 그 내용을 읽고, 다음 내용 읽기로 이어서 들을 수 있습니다",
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
    description: "어두운 테마로 표시합니다",
    toggle: "toggleDarkMode" as const
  }
];

export function DisplaySettingsSection() {
  const {
    readAloud,
    highContrast,
    darkMode,
    fontScale,
    toggleReadAloud,
    toggleHighContrast,
    toggleDarkMode,
    increaseFontScale,
    decreaseFontScale,
    accountSaveStatus,
    retryAccountSave
  } = useAccessibility();
  const { user } = useAuth();

  const values = { readAloud, highContrast, darkMode };
  const toggles = {
    toggleReadAloud,
    toggleHighContrast,
    toggleDarkMode
  };

  return (
    <div className="max-w-xl space-y-3">
      <AccessibilityAccountSaveHint
        status={accountSaveStatus}
        loggedIn={Boolean(user)}
        saving={accountSaveStatus === "saving"}
        onRetry={retryAccountSave}
      />

      <ul className="border-hairline divide-hairline divide-y overflow-hidden rounded-2xl border">
        {TOGGLES.map(({ key, label, description, toggle }) => (
          <li key={key}>
            <button
              type="button"
              onClick={toggles[toggle]}
              className="hover:bg-surface-soft focus-visible:ring-ring flex min-h-16 w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
              aria-pressed={values[key]}
            >
              <span className="min-w-0">
                <span className="text-ink block text-[15px] font-semibold">{label}</span>
                <span className="text-stone mt-0.5 block text-xs leading-4 break-keep">
                  {description}
                </span>
              </span>
              <SwitchTrack checked={values[key]} />
            </button>
          </li>
        ))}

        <li className="flex min-h-16 w-full items-center justify-between gap-4 px-4 py-3">
          <span className="min-w-0">
            <span className="text-ink block text-[15px] font-semibold">화면 확대</span>
            <span className="text-stone mt-0.5 block text-xs">텍스트 크기를 조절합니다</span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={decreaseFontScale}
              disabled={fontScale <= FONT_SCALE_MIN}
              className="border-hairline text-ink hover:bg-surface flex h-11 w-11 items-center justify-center rounded-full border text-lg font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="화면 축소"
            >
              −
            </button>
            <span
              className="text-ink w-12 text-center text-sm font-semibold tabular-nums"
              aria-live="polite"
            >
              {fontScale}%
            </span>
            <button
              type="button"
              onClick={increaseFontScale}
              disabled={fontScale >= FONT_SCALE_MAX}
              className="border-hairline text-ink hover:bg-surface flex h-11 w-11 items-center justify-center rounded-full border text-lg font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="화면 확대"
            >
              +
            </button>
          </span>
        </li>
      </ul>
    </div>
  );
}
