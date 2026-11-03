"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, User, Palette, Accessibility, Monitor, Shield } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ProfileSection } from "@/components/screens/mypage-settings/ProfileSection";
import { ThemesSection } from "@/components/screens/mypage-settings/ThemesSection";
import { AccessibilityNeedsSection } from "@/components/screens/mypage-settings/AccessibilityNeedsSection";
import { DisplaySettingsSection } from "@/components/screens/mypage-settings/DisplaySettingsSection";
import { AccountSection } from "@/components/screens/mypage-settings/AccountSection";

const SECTIONS = [
  { key: "profile", label: "개인정보", icon: User },
  { key: "themes", label: "선호 테마", icon: Palette },
  { key: "accessibility", label: "여행 접근성", icon: Accessibility },
  { key: "display", label: "화면 설정", icon: Monitor },
  { key: "account", label: "계정", icon: Shield }
] as const;

export type SettingsSectionKey = (typeof SECTIONS)[number]["key"];

const SECTION_KEYS = new Set<string>(SECTIONS.map((s) => s.key));

function resolveSection(sectionParam: string | string[] | undefined): SettingsSectionKey {
  const raw =
    typeof sectionParam === "string"
      ? sectionParam
      : Array.isArray(sectionParam)
        ? sectionParam[0]
        : undefined;
  if (raw && SECTION_KEYS.has(raw)) return raw as SettingsSectionKey;
  return "profile";
}

function sectionHref(key: SettingsSectionKey) {
  return key === "profile" ? "/mypage/settings" : `/mypage/settings/${key}`;
}

export default function MyPageSettings() {
  const params = useParams();
  const router = useRouter();
  const { loading: authLoading } = useAuth();
  const section = resolveSection(params.section as string | string[] | undefined);
  const dirtyRef = useRef(false);
  const [, setDirtyTick] = useState(0);

  const setDirty = useCallback((dirty: boolean) => {
    dirtyRef.current = dirty;
    setDirtyTick((n) => n + 1);
  }, []);

  const confirmLeave = useCallback(() => {
    if (!dirtyRef.current) return true;
    return window.confirm("저장하지 않은 변경사항이 있습니다. 이동할까요?");
  }, []);

  const goSection = useCallback(
    (key: SettingsSectionKey) => {
      if (key === section) return;
      if (!confirmLeave()) return;
      dirtyRef.current = false;
      router.push(sectionHref(key));
    },
    [confirmLeave, router, section]
  );

  const goBack = useCallback(() => {
    if (!confirmLeave()) return;
    dirtyRef.current = false;
    router.push("/mypage");
  }, [confirmLeave, router]);

  // 모바일 칩 줄: 현재 카테고리 칩이 화면 밖이면 보이도록 가로로만 맞춘다
  const chipRowRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = chipRowRef.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !active) return;
    row.scrollLeft = active.offsetLeft - row.clientWidth / 2 + active.clientWidth / 2;
  }, [section, authLoading]);

  const title = useMemo(() => SECTIONS.find((s) => s.key === section)?.label ?? "설정", [section]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-3" role="status" aria-label="불러오는 중">
        <div className="skeleton h-8 w-28" aria-hidden="true" />
        <div className="flex gap-2 overflow-hidden" aria-hidden="true">
          {[72, 80, 88, 72, 56].map((w, i) => (
            <div key={i} className="skeleton h-11 shrink-0 rounded-full" style={{ width: w }} />
          ))}
        </div>
        <div className="surface-group space-y-3 p-5" aria-hidden="true">
          <div className="skeleton h-20 w-20 rounded-full" />
          <div className="skeleton h-14 rounded-2xl" />
          <div className="skeleton h-14 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      {/* 상단: 뒤로 + 화면 제목 */}
      <div className="mb-3 flex items-center gap-1">
        <button
          type="button"
          onClick={goBack}
          aria-label="마이페이지로 돌아가기"
          className="text-ink hover:bg-elevated pressable focus-visible:ring-ring -ml-2.5 inline-flex h-11 w-11 items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className="text-title text-ink">설정</h1>
      </div>

      {/* 모바일: 채운 칩 가로 스크롤 */}
      <nav
        ref={chipRowRef}
        aria-label="설정 카테고리"
        className="scroll-row -mx-4 mb-3 scroll-px-4 gap-2 px-4 md:hidden"
      >
        {SECTIONS.map(({ key, label }) => {
          const active = section === key;
          return (
            <button
              key={key}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => goSection(key)}
              className={`pressable text-label focus-visible:ring-ring inline-flex min-h-11 items-center rounded-full px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
                active
                  ? "bg-accent text-accent-foreground"
                  : "bg-elevated text-slate hover:bg-elevated-pressed"
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-start gap-3">
        {/* 데스크톱: 좌측 목록 */}
        <nav
          aria-label="설정 카테고리"
          className="surface-group hidden w-56 shrink-0 flex-col gap-0.5 p-2 md:flex"
        >
          {SECTIONS.map(({ key, label, icon: Icon }) => {
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => goSection(key)}
                className={`text-body focus-visible:ring-ring flex min-h-12 items-center gap-3 rounded-xl px-3 text-left font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                  active
                    ? "bg-accent-soft text-accent-soft-foreground"
                    : "text-slate hover:bg-surface hover:text-ink"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        <div key={section} className="surface-group animate-rise min-w-0 flex-1 p-5 md:p-7">
          <h2 className="text-heading text-ink sr-only md:not-sr-only md:mb-5 md:block">{title}</h2>

          {section === "profile" && <ProfileSection onDirtyChange={setDirty} />}
          {section === "themes" && <ThemesSection onDirtyChange={setDirty} />}
          {section === "accessibility" && <AccessibilityNeedsSection onDirtyChange={setDirty} />}
          {section === "display" && <DisplaySettingsSection />}
          {section === "account" && <AccountSection />}
        </div>
      </div>
    </div>
  );
}
