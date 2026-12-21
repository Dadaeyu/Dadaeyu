"use client";

import type { ReactNode } from "react";
import { Theme, defineTheme } from "@astryxdesign/core/theme";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import koKR from "@astryxdesign/core/locales/ko-KR.json";
import { useAccessibility } from "@/context/AccessibilityContext";

/**
 * Astryx(Meta 디자인 시스템) 부품을 다대유 모양으로 쓰기 위한 테마.
 * 값은 전부 다대유 토큰을 가리키므로 다크·고대비·쉬운 화면 전환을 그대로 따라간다.
 * 주의: Astryx 토큰 중 --color-accent / --color-border / --color-error 는 다대유 Tailwind 토큰과
 * 이름이 같다. 자기 자신을 참조하면 순환이 되므로 반드시 원본 변수(--accent, --border …)를 가리킨다.
 */
const dadaeyuTheme = defineTheme({
  name: "dadaeyu",
  tokens: {
    "--color-accent": "var(--accent)",
    "--color-accent-muted": "var(--accent-soft)",
    "--color-on-accent": "var(--accent-foreground)",
    "--color-text-accent": "var(--accent)",
    "--color-icon-accent": "var(--accent)",
    "--color-background-body": "var(--canvas)",
    "--color-background-surface": "var(--elevated)",
    "--color-background-card": "var(--elevated)",
    "--color-background-popover": "var(--elevated)",
    "--color-background-muted": "var(--color-surface)",
    "--color-text-primary": "var(--color-ink)",
    "--color-text-secondary": "var(--color-steel)",
    "--color-text-disabled": "var(--color-mute)",
    "--color-icon-primary": "var(--color-ink)",
    "--color-icon-secondary": "var(--color-steel)",
    "--color-icon-disabled": "var(--color-mute)",
    "--color-border": "var(--border)",
    "--color-border-emphasized": "var(--color-stone)",
    "--color-error": "#d45656",
    "--color-text-error": "var(--destructive)",
    "--color-border-error": "var(--destructive)",
    "--color-icon-error": "var(--destructive)",
    "--color-overlay": "rgb(0 0 0 / 0.45)",
    "--focus-outline-color": "var(--ring)",
    "--font-family-body": "var(--font-sans)",
    "--font-family-heading": "var(--font-sans)",
    "--font-size-base": "0.9375rem",
    "--font-weight-medium": "500",
    "--font-weight-normal": "400",
    "--radius-inner": "8px",
    "--radius-element": "12px",
    "--radius-container": "20px",
    "--size-element-sm": "36px",
    "--size-element-md": "44px",
    "--size-element-lg": "48px",
    "--shadow-med": "var(--shadow-float)",
    "--shadow-high": "var(--shadow-sheet)"
  }
});

const messages = { "ko-KR": koKR };

export function AstryxProvider({ children }: { children: ReactNode }) {
  const { darkMode } = useAccessibility();
  return (
    <InternationalizationProvider locale="ko-KR" messages={messages}>
      <Theme theme={dadaeyuTheme} mode={darkMode ? "dark" : "light"}>
        {children}
      </Theme>
    </InternationalizationProvider>
  );
}
