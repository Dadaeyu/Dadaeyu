"use client";

import { useCallback, useMemo, useRef, useState } from "react";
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

  const title = useMemo(() => SECTIONS.find((s) => s.key === section)?.label ?? "설정", [section]);

  if (authLoading) {
    return (
      <div
        className="mx-auto max-w-4xl animate-pulse space-y-4"
        role="status"
        aria-label="불러오는 중"
      >
        <div className="bg-surface h-8 w-40 rounded-lg" />
        <div className="bg-surface h-11 rounded-xl" />
        <div className="bg-surface h-64 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      {/* 상단: 뒤로 + 화면 제목 */}
      <div className="-mt-2 mb-3 flex items-center gap-1">
        <button
          type="button"
          onClick={goBack}
          aria-label="마이페이지로 돌아가기"
          className="text-ink hover:bg-surface focus-visible:ring-ring -ml-2 inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="text-ink text-[22px] leading-tight font-bold">설정</h1>
      </div>

      {/* 모바일: 밑줄 탭 */}
      <nav
        aria-label="설정 카테고리"
        className="border-hairline -mx-4 mb-5 flex overflow-x-auto border-b px-2 md:hidden"
      >
        {SECTIONS.map(({ key, label }) => {
          const active = section === key;
          return (
            <button
              key={key}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => goSection(key)}
              className={`-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm font-semibold whitespace-nowrap transition-colors ${
                active ? "border-accent text-ink" : "text-steel hover:text-ink border-transparent"
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      <div className="md:border-hairline flex gap-8 md:rounded-2xl md:border md:p-2">
        {/* 데스크톱: 좌측 목록 */}
        <nav aria-label="설정 카테고리" className="hidden w-52 shrink-0 flex-col gap-0.5 md:flex">
          {SECTIONS.map(({ key, label, icon: Icon }) => {
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => goSection(key)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-left text-sm font-semibold transition-colors ${
                  active
                    ? "bg-accent-soft text-accent-soft-foreground"
                    : "text-steel hover:bg-surface hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1 md:py-4 md:pr-4">
          <h2 className="text-ink mb-5 text-lg font-semibold">{title}</h2>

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
