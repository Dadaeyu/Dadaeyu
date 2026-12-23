"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Accessibility,
  Baby,
  Check,
  ChevronRight,
  Ear,
  Eye,
  Footprints,
  Search
} from "lucide-react";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import { Mascot } from "@/components/ui/Mascot";
import { haptic } from "@/lib/haptics";
import {
  getHomeRecommendationNeedIds,
  HOME_NEED_OPTIONS,
  type HomeNeedId
} from "@/features/home/homeData";
import { HomeWeatherChip, type HomeWeatherState } from "@/features/home/HomeWeatherNotice";
import { getHomeGreeting, useHomeNow } from "@/features/home/useHomeClock";
import type { HomeExperience } from "@/features/home/useHomeExperience";

export const HOME_NEED_ICONS = {
  step_free: Accessibility,
  visual_guidance: Eye,
  hearing_guidance: Ear,
  stroller_friendly: Footprints,
  family_support: Baby
} satisfies Partial<Record<HomeNeedId, typeof Accessibility>>;

export const HOME_VISIT_SITUATIONS = [
  {
    id: "step_free",
    label: "계단 없는 이동",
    description: "턱 없는 출입구나 경사로가 확인된 곳"
  },
  {
    id: "visual_guidance",
    label: "시각 지원",
    description: "점자·음성·보조견 지원 정보가 있는 곳"
  },
  {
    id: "hearing_guidance",
    label: "청각 지원",
    description: "수어·자막·보청 지원 정보가 있는 곳"
  },
  {
    id: "stroller_friendly",
    label: "유모차 이동",
    description: "유모차 정보와 턱 없는 출입이 함께 확인된 곳"
  },
  {
    id: "family_support",
    label: "영유아 동반",
    description: "수유실·아기의자·기저귀 교환 정보가 있는 곳"
  }
] as const satisfies ReadonlyArray<{
  id: HomeNeedId;
  label: string;
  description: string;
}>;

/** 필요한 도움 칩의 의미 아이콘. 쉬운 화면은 lucide(HOME_NEED_ICONS)를 그대로 쓴다. */
export const HOME_NEED_SYMBOL_ICONS = {
  step_free: "wheelchair",
  visual_guidance: "eye",
  hearing_guidance: "ear",
  stroller_friendly: "baby",
  family_support: "baby-bottle",
  accessible_toilet: "restroom"
} satisfies Partial<Record<HomeNeedId, SymbolIconName>>;

/** 퀵메뉴 의미 아이콘 뒤 옅은 틴트 사각형(다크는 같은 색상의 짙은 톤). */
const QUICK_MENU_TONES = {
  green: "bg-[#e3f5ee] dark:bg-[#12332a]",
  blue: "bg-[#e8f0fd] dark:bg-[#172a49]",
  violet: "bg-[#efeafd] dark:bg-[#2a2148]",
  orange: "bg-[#fdefe6] dark:bg-[#40261a]"
} as const;

export function HomeHero({
  experience,
  weather,
  onOpenChat
}: {
  experience: HomeExperience;
  weather: HomeWeatherState;
  onOpenChat: () => void;
}) {
  const now = useHomeNow();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const displayName = experience.auth.user ? experience.auth.member?.nickname?.trim() : "";
  const greeting = getHomeGreeting(now);

  const quickMenu = [
    { key: "map", href: "/map", label: "지도", icon: "map", tone: "green" },
    {
      key: "course",
      href: "/course?tab=recommend",
      label: "AI 코스",
      icon: "sparkles",
      tone: "blue"
    },
    { key: "chat", onClick: onOpenChat, label: "다유에게", icon: "chat", tone: "violet" },
    { key: "call", href: "tel:15881668", label: "이동지원 콜", icon: "minibus", tone: "orange" }
  ] as const;

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/map?query=${encodeURIComponent(q)}` : "/map");
  };

  return (
    <section
      id="home-intro"
      className="scroll-mt-24 pt-1 sm:pt-4"
      aria-labelledby="home-heading"
      aria-busy={experience.loadState === "loading"}
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="text-steel text-body min-w-0 truncate font-semibold" suppressHydrationWarning>
          {displayName ? `${displayName}님, ${greeting}` : greeting}
        </p>
        <HomeWeatherChip weather={weather} />
      </div>
      <h1 id="home-heading" className="text-ink text-display mt-0.5 break-keep">
        계단 걱정 없이,
        <br className="sm:hidden" /> 오늘 대전 어디 갈까요?
      </h1>

      {/* 시안 A — 첫 화면 원탭 통합 검색바 */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-elevated focus-within:ring-ring mt-5 flex h-14 items-center gap-2 rounded-2xl pr-2 pl-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] focus-within:ring-2"
        role="search"
        aria-label="대전 무장애 장소 검색"
      >
        <Search className="text-ink h-5 w-5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="장소, 휠체어, 수유실, 성심당 검색"
          aria-label="장소 또는 편의시설 검색"
          className="text-ink text-body placeholder:text-stone h-full min-w-0 flex-1 bg-transparent font-medium outline-none"
        />
        <button
          type="submit"
          className="pressable bg-accent text-accent-foreground hover:bg-accent-hover text-label inline-flex h-10 shrink-0 items-center justify-center rounded-xl px-4 font-bold"
        >
          검색
        </button>
      </form>

      <nav aria-label="바로가기" className="surface-group mt-3 grid grid-cols-4 gap-1.5 p-2">
        {quickMenu.map((item) => {
          const inner = (
            <>
              <span
                className={`flex size-[min(3.25rem,56px)] items-center justify-center rounded-[1.125rem] ${QUICK_MENU_TONES[item.tone]}`}
              >
                <SymbolIcon name={item.icon} size={30} />
              </span>
              <span className="text-ink max-w-full text-center text-[length:min(0.875rem,14px)] leading-tight font-semibold break-keep whitespace-nowrap">
                {item.label}
              </span>
            </>
          );
          const className =
            "pressable pressable-row focus-visible:ring-ring flex min-h-[5.5rem] min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl px-0.5 focus-visible:ring-2 focus-visible:outline-none";
          if ("onClick" in item) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-haspopup="dialog"
                aria-label="다유에게 물어보기"
                className={className}
              >
                {inner}
              </button>
            );
          }
          return (
            <Link
              key={item.key}
              href={item.href}
              className={className}
              aria-label={
                item.key === "call" ? "이동지원 콜, 사랑나눔콜 1588-1668에 전화하기" : undefined
              }
            >
              {inner}
            </Link>
          );
        })}
      </nav>
    </section>
  );
}

function getNeedLabel(needId: HomeNeedId) {
  return HOME_NEED_OPTIONS.find((option) => option.id === needId)?.label ?? needId;
}

/**
 * 내 이동 조건.
 * - 조건이 없으면(첫 방문·비로그인 포함) 다유가 조건 고르기를 권하는 카드
 * - 조건이 있으면 고른 조건 칩 + "변경" (누르면 전체 선택지를 펼친다)
 * 로그인 확인 중에는 첫 방문 카드와 같은 모양을 비활성으로 유지해 자리가 흔들리지 않게 한다.
 */
export function HomeNeedsPicker({
  experience,
  easyMode
}: {
  experience: HomeExperience;
  easyMode: boolean;
}) {
  const { auth } = experience;
  const [editing, setEditing] = useState(false);
  const recommendationNeedIds = getHomeRecommendationNeedIds(experience.selectedNeedIds);
  const hasSelection = recommendationNeedIds.length > 0;
  const mode = auth.loading || !hasSelection ? "onboarding" : editing ? "picker" : "summary";
  const savedNeedKey = getHomeRecommendationNeedIds(experience.savedNeedIds ?? [])
    .slice()
    .sort()
    .join(",");
  const isSavedSelection =
    Boolean(auth.user) &&
    hasSelection &&
    savedNeedKey === recommendationNeedIds.slice().sort().join(",");
  const toiletSelected = experience.selectedNeedIds.includes("accessible_toilet");

  const selectNeed = (needId: HomeNeedId) => {
    experience.toggleNeed(needId);
    haptic("tap");
    if (mode !== "onboarding") return;
    setEditing(false);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.getElementById("home-recommendations")?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
          block: "start"
        });
      });
    });
  };
  const clearNeeds = () => {
    experience.clearNeeds();
    setEditing(false);
  };
  const chipClass = (selected: boolean) =>
    `pressable inline-flex min-h-11 items-center gap-1.5 rounded-full border pr-3.5 pl-2 text-label font-semibold whitespace-nowrap transition-[background-color,border-color,color] focus-visible:ring-accent/40 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50 ${
      selected
        ? "border-primary bg-primary text-primary-foreground"
        : "border-transparent bg-surface text-ink hover:bg-elevated-pressed"
    }`;

  if (mode === "summary") {
    return (
      <section
        id="home-needs"
        className="surface-group scroll-mt-24 p-5"
        aria-labelledby="needs-title"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="needs-title" className="text-ink text-subheading break-keep">
            {isSavedSelection ? "저장된 내 이동 조건" : "내 이동 조건"}
          </h2>
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-expanded={false}
            aria-controls="home-needs"
            aria-label="이동 조건 변경"
            className="text-steel hover:text-ink focus-visible:ring-ring text-label -mr-2 inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-xl px-2 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
          >
            변경
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="적용 중인 조건">
          {recommendationNeedIds.map((needId) => (
            <li
              key={needId}
              className="bg-accent-soft text-accent-soft-foreground text-label inline-flex min-h-10 items-center gap-1.5 rounded-full pr-3.5 pl-2 font-semibold"
            >
              <NeedIcon needId={needId} />
              {getNeedLabel(needId)}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const onboarding = mode === "onboarding";

  return (
    <section
      id="home-needs"
      className="surface-group scroll-mt-24 p-5"
      aria-labelledby="needs-title"
      aria-busy={auth.loading}
    >
      {auth.loading ? (
        <span className="sr-only" role="status">
          저장된 도움 선택을 확인하고 있어요.
        </span>
      ) : null}
      <div className={`flex items-start justify-between gap-3 ${easyMode ? "flex-col" : ""}`}>
        <div className="min-w-0">
          <h2 id="needs-title" className="text-ink text-heading break-keep">
            {onboarding ? "다유와 함께 내 이동 조건을 정해 볼까요?" : "필요한 도움을 골라 주세요"}
          </h2>
          <p className="text-steel text-label mt-1 font-normal break-keep">
            {easyMode
              ? "하나를 고르면 바로 아래에 장소 4곳이 보여요."
              : "고른 조건이 확인된 곳부터 보여드려요."}
          </p>
        </div>

        {onboarding ? (
          <Mascot size={64} float className="-mt-1 -mr-1 shrink-0" />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="pressable bg-accent text-accent-foreground hover:bg-accent-hover focus-visible:ring-ring text-label -mt-1 inline-flex min-h-10 shrink-0 items-center rounded-full px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
          >
            완료
          </button>
        )}
      </div>

      <fieldset className="mt-4 min-w-0">
        <legend className="sr-only">필요한 도움 · 여러 개 선택 가능</legend>
        <div className="home-needs-grid flex flex-wrap gap-2">
          {HOME_VISIT_SITUATIONS.map((option) => {
            const selected = experience.selectedNeedIds.includes(option.id);
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => selectNeed(option.id)}
                disabled={auth.loading}
                aria-pressed={selected}
                aria-label={`${option.label}: ${option.description}`}
                aria-controls="home-recommendations"
                title={option.description}
                className={chipClass(selected)}
              >
                <NeedIcon needId={option.id} />
                {option.label}
                {selected ? (
                  <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <legend className="sr-only">추가로 확인할 시설 · 선택 사항</legend>
        <span className="text-stone text-label" aria-hidden="true">
          추가 시설
        </span>
        <button
          type="button"
          onClick={() => selectNeed("accessible_toilet")}
          disabled={auth.loading}
          aria-pressed={toiletSelected}
          aria-label="장애인 화장실: 장애인 화장실이 확인된 장소만 보기"
          aria-controls="home-recommendations"
          className={chipClass(toiletSelected)}
        >
          <NeedIcon needId="accessible_toilet" />
          장애인 화장실
          {toiletSelected ? (
            <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          ) : null}
        </button>
        {!onboarding ? (
          <button
            type="button"
            onClick={clearNeeds}
            className="text-steel hover:text-ink text-label ml-auto min-h-11 shrink-0 px-2 font-semibold whitespace-nowrap transition-colors"
          >
            선택 초기화
          </button>
        ) : null}
      </fieldset>

      {onboarding && !auth.loading && !auth.user ? (
        <Link
          href="/login?next=%2F"
          className="pressable-row border-hairline-soft text-steel hover:text-ink focus-visible:ring-ring text-label -mx-2 mt-4 flex min-h-11 items-center justify-between gap-2 rounded-b-xl border-t px-2 pt-3 font-medium focus-visible:ring-2 focus-visible:outline-none"
        >
          <span className="break-keep">로그인하면 고른 조건을 저장해 둘 수 있어요</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      ) : null}
    </section>
  );
}

function NeedIcon({ needId }: { needId: HomeNeedId }) {
  const name = (HOME_NEED_SYMBOL_ICONS as Partial<Record<HomeNeedId, SymbolIconName>>)[needId];
  if (!name) return <Accessibility className="h-4 w-4" aria-hidden="true" />;
  return <SymbolIcon name={name} size={24} />;
}
