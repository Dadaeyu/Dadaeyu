"use client";

import Link from "next/link";
import {
  Accessibility,
  Baby,
  Check,
  Ear,
  Eye,
  Footprints,
  Bus,
  MapPinned,
  MessageCircle,
  Route,
  Search
} from "lucide-react";
import { getHomeRecommendationNeedIds, type HomeNeedId } from "@/features/home/homeData";
import type { HomeExperience } from "@/features/home/useHomeExperience";

export const HOME_NEED_ICONS = {
  step_free: Footprints,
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

const QUICK_MENU_TONES = {
  green: "bg-[#e3f5ee] text-[#00715b] dark:bg-[#12332a] dark:text-[#5ecfb0]",
  blue: "bg-[#e8f0fd] text-[#2c5cab] dark:bg-[#172a49] dark:text-[#8fb4f0]",
  violet: "bg-[#efeafd] text-[#5b3fc4] dark:bg-[#2a2148] dark:text-[#b7a6f5]",
  orange: "bg-[#fdefe6] text-[#c2551a] dark:bg-[#40261a] dark:text-[#f3a77a]"
} as const;

export function HomeHero({
  experience,
  onOpenChat
}: {
  experience: HomeExperience;
  onOpenChat: () => void;
}) {
  const displayName = experience.auth.user ? experience.auth.member?.nickname?.trim() : "";
  const hasRecommendationNeeds = getHomeRecommendationNeedIds(experience.selectedNeedIds).length;
  const introCopy = hasRecommendationNeeds
    ? "선택한 조건이 확인된 장소부터 보여드려요."
    : "이동·편의 정보가 확인된 장소를 골라 보세요.";

  const quickMenu = [
    { key: "map", href: "/map", label: "지도", Icon: MapPinned, tone: "green" },
    { key: "course", href: "/course?tab=recommend", label: "AI 코스", Icon: Route, tone: "blue" },
    { key: "chat", onClick: onOpenChat, label: "다유에게", Icon: MessageCircle, tone: "violet" },
    { key: "call", href: "tel:15881668", label: "이동지원 콜", Icon: Bus, tone: "orange" }
  ] as const;

  return (
    <section
      id="home-intro"
      className="scroll-mt-24 pt-1 sm:pt-4"
      aria-labelledby="home-heading"
      aria-busy={experience.loadState === "loading"}
    >
      <p className="text-accent text-label font-semibold break-keep">
        {displayName ? `${displayName}님을 위한 대전 무장애 여행` : "대전 무장애 여행"}
      </p>
      <h1 id="home-heading" className="text-ink text-display mt-1 break-keep">
        대전에서 어디로 가볼까요?
      </h1>
      <p className="text-steel text-body mt-1 break-keep">{introCopy}</p>

      <Link
        href="/map"
        className="bg-elevated text-stone pressable focus-visible:ring-ring mt-5 flex h-14 items-center gap-3 rounded-2xl px-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] focus-visible:ring-2 focus-visible:outline-none"
        aria-label="지도에서 장소·주소 검색"
      >
        <Search className="text-ink h-5 w-5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
        <span className="text-body truncate">장소·주소·편의시설 검색</span>
      </Link>

      <nav aria-label="바로가기" className="surface-group mt-3 grid grid-cols-4 gap-1 p-2">
        {quickMenu.map((item) => {
          const inner = (
            <>
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-2xl ${QUICK_MENU_TONES[item.tone]}`}
              >
                <item.Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="text-ink text-label font-semibold whitespace-nowrap">
                {item.label}
              </span>
            </>
          );
          const className =
            "pressable pressable-row focus-visible:ring-ring flex min-h-[5.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl focus-visible:ring-2 focus-visible:outline-none";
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
              aria-label={item.key === "call" ? "사랑나눔콜 1588-1668 전화하기" : undefined}
            >
              {inner}
            </Link>
          );
        })}
      </nav>
    </section>
  );
}

export function HomeNeedsPicker({
  experience,
  easyMode
}: {
  experience: HomeExperience;
  easyMode: boolean;
}) {
  const { auth } = experience;
  const recommendationNeedIds = getHomeRecommendationNeedIds(experience.selectedNeedIds);
  const toiletSelected = experience.selectedNeedIds.includes("accessible_toilet");
  const selectNeedAndShowResults = (needId: HomeNeedId) => {
    experience.toggleNeed(needId);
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
  const chipClass = (selected: boolean) =>
    `inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-[background-color,border-color,color,transform] focus-visible:ring-accent/40 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98] disabled:opacity-50 motion-reduce:transform-none ${
      selected
        ? "border-accent bg-accent-soft text-accent-soft-foreground"
        : "border-transparent bg-surface text-slate hover:bg-elevated-pressed"
    }`;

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
      <div className={`flex items-center justify-between gap-3 ${easyMode ? "flex-col" : ""}`}>
        <div className="min-w-0">
          <h2 id="needs-title" className="text-ink text-heading break-keep">
            필요한 도움을 골라 주세요
          </h2>
          <p className="text-steel text-label mt-1 font-normal break-keep">
            {easyMode
              ? "하나를 고르면 바로 아래에 장소 4곳이 보여요."
              : "고르면 아래 추천 장소가 바로 바뀌어요."}
          </p>
        </div>

        <button
          type="button"
          onClick={experience.clearNeeds}
          disabled={auth.loading || !recommendationNeedIds.length}
          aria-hidden={!recommendationNeedIds.length}
          className={`text-steel hover:text-ink min-h-11 shrink-0 px-2 text-[13px] font-semibold whitespace-nowrap transition-colors ${!recommendationNeedIds.length ? "invisible" : ""} ${
            easyMode
              ? "border-hairline text-accent w-full rounded-xl border bg-white text-center"
              : ""
          }`}
        >
          선택 초기화
        </button>
      </div>

      <fieldset className="mt-3 min-w-0">
        <legend className="sr-only">필요한 도움 · 하나 선택</legend>
        <div className="home-needs-grid flex flex-wrap gap-2">
          {HOME_VISIT_SITUATIONS.map((option) => {
            const selected = experience.selectedNeedIds.includes(option.id);
            const Icon = HOME_NEED_ICONS[option.id];
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => selectNeedAndShowResults(option.id)}
                disabled={auth.loading}
                aria-pressed={selected}
                aria-label={`${option.label}: ${option.description}`}
                aria-controls="home-recommendations"
                title={option.description}
                className={chipClass(selected)}
              >
                {selected ? (
                  <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <Icon className="text-stone h-4 w-4" aria-hidden="true" />
                )}
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <legend className="sr-only">추가로 확인할 시설 · 선택 사항</legend>
        <span className="text-stone text-[13px] font-medium" aria-hidden="true">
          추가 시설
        </span>
        <button
          type="button"
          onClick={() => selectNeedAndShowResults("accessible_toilet")}
          disabled={auth.loading}
          aria-pressed={toiletSelected}
          aria-label="장애인 화장실: 장애인 화장실이 확인된 장소만 보기"
          aria-controls="home-recommendations"
          className={chipClass(toiletSelected)}
        >
          {toiletSelected ? (
            <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <Accessibility className="text-stone h-4 w-4" aria-hidden="true" />
          )}
          장애인 화장실
        </button>
      </fieldset>
    </section>
  );
}
