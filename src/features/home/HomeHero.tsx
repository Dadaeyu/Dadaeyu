"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Accessibility,
  Baby,
  Check,
  Ear,
  Eye,
  Footprints,
  MapPinned,
  MessageCircle,
  Search
} from "lucide-react";
import { getHomeRecommendationNeedIds, type HomeNeedId } from "@/features/home/homeData";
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

export function HomeHero({
  experience,
  onOpenChat
}: {
  experience: HomeExperience;
  onOpenChat: () => void;
}) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const displayName = experience.auth.user ? experience.auth.member?.nickname?.trim() : "";
  const hasRecommendationNeeds = getHomeRecommendationNeedIds(experience.selectedNeedIds).length;
  const introCopy = hasRecommendationNeeds
    ? "고른 조건에 맞는 대전 장소를 바로 비교해 보세요."
    : "경사로·화장실·수유실까지 확인된 대전 장소를 한눈에 찾으세요.";

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/map?query=${encodeURIComponent(q)}` : "/map");
  };

  return (
    <section
      id="home-intro"
      className="bg-card scroll-mt-24 rounded-3xl p-5 sm:p-7"
      aria-labelledby="home-heading"
      aria-busy={experience.loadState === "loading"}
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:gap-6">
        <div className="min-w-0">
          <p className="text-brand-700 text-xs font-bold sm:text-sm">
            {displayName ? `${displayName}님을 위한 대전 무장애 여행` : "대전 무장애 여행"}
          </p>
          <h1
            id="home-heading"
            className="text-ink mt-1.5 text-[1.6rem] leading-[1.2] font-extrabold tracking-[-0.035em] break-keep sm:text-[2.2rem]"
          >
            계단 걱정 없이,
            <br className="sm:hidden" /> 오늘 대전 어디 갈까요?
          </h1>
          <p className="text-slate mt-2 max-w-[42rem] text-sm leading-5 break-keep sm:text-base sm:leading-6">
            {introCopy}
          </p>
        </div>

        <div className="home-action-grid grid grid-cols-2 gap-2 md:w-[22rem]">
          <Link
            href="/map"
            className="bg-primary text-primary-foreground hover:bg-charcoal inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-bold transition-colors sm:min-h-11 sm:px-4"
          >
            <MapPinned className="h-4 w-4" aria-hidden="true" />
            신호등 지도
          </Link>
          <button
            type="button"
            onClick={onOpenChat}
            className="bg-surface text-ink hover:bg-brand-50 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-2 text-sm font-bold transition-colors sm:min-h-11 sm:px-4"
            aria-haspopup="dialog"
          >
            <MessageCircle className="text-brand-700 h-4 w-4" aria-hidden="true" />
            <span className="sm:hidden">다유에게 묻기</span>
            <span className="hidden sm:inline">다유에게 물어보기</span>
          </button>
        </div>
      </div>

      {/* 시안 A — 첫 화면 원탭 통합 검색바 */}
      <form
        onSubmit={handleSearchSubmit}
        className="home-search-row bg-surface mt-4 flex items-center gap-2 rounded-2xl px-3.5 py-1.5"
        role="search"
        aria-label="대전 무장애 장소 검색"
      >
        <Search className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="장소, 휠체어, 수유실, 성심당 검색"
          aria-label="장소 또는 편의시설 검색"
          className="home-search-input text-ink placeholder:text-stone min-h-10 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none"
        />
        <button
          type="submit"
          className="home-search-submit bg-brand-700 hover:bg-brand-800 inline-flex h-9 shrink-0 items-center justify-center rounded-xl px-3 text-xs font-bold text-white transition-colors"
        >
          검색
        </button>
      </form>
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

  return (
    <section
      id="home-needs"
      className="bg-card scroll-mt-24 p-5 sm:p-6"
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
          <p className="text-brand-800 flex items-center gap-2 text-xs font-semibold sm:text-sm">
            <span
              className="bg-brand-800 grid size-6 place-items-center rounded-full text-[0.7rem] text-white"
              aria-hidden="true"
            >
              1
            </span>
            나에게 맞춰 보기 · 도움 선택
          </p>
          <h2
            id="needs-title"
            className="text-ink mt-2 text-xl font-semibold break-keep sm:text-2xl"
          >
            필요한 도움을 골라 주세요
          </h2>
          <p className="text-steel mt-1 text-xs leading-5 break-keep sm:text-sm">
            {easyMode
              ? "하나를 고르면 바로 아래에 장소 4곳이 보여요."
              : "조건을 고르면 아래 추천 4곳이 바로 바뀌어요."}
          </p>
        </div>

        <button
          type="button"
          onClick={experience.clearNeeds}
          disabled={auth.loading || !recommendationNeedIds.length}
          aria-hidden={!recommendationNeedIds.length}
          className={`text-steel hover:text-brand-800 min-h-11 shrink-0 px-2 text-xs font-semibold transition-colors sm:text-sm ${!recommendationNeedIds.length ? "invisible" : ""} ${
            easyMode
              ? "border-hairline text-brand-800 w-full rounded-xl border bg-white text-center"
              : ""
          }`}
        >
          선택 초기화
        </button>
      </div>

      <fieldset className="mt-5 min-w-0">
        <legend className="text-ink flex w-full items-center justify-between gap-3 text-sm font-semibold">
          <span>필요한 도움</span>
          <span className="text-steel text-xs font-normal">하나 선택</span>
        </legend>
        <div className="home-needs-grid mt-2 grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-5">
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
                className={`relative flex min-w-0 gap-2 rounded-2xl text-left transition-[background-color,color,transform] duration-150 disabled:opacity-50 motion-reduce:transform-none ${
                  easyMode
                    ? "min-h-16 items-center p-3"
                    : "min-h-[3.75rem] items-center p-2.5 last:col-span-2 sm:p-3 md:min-h-[4.5rem] md:items-start md:last:col-span-1"
                } ${
                  selected
                    ? "bg-primary text-primary-foreground active:scale-[0.98]"
                    : "bg-surface text-ink hover:bg-brand-50 active:scale-[0.98]"
                }`}
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                    selected ? "bg-white/15" : "bg-brand-50 text-brand-800"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm leading-tight font-semibold break-keep">
                    {option.label}
                  </span>
                  {!easyMode ? (
                    <span
                      className={`mt-1 hidden text-xs leading-[1.15rem] break-keep md:block ${
                        selected ? "text-white/80" : "text-steel"
                      }`}
                    >
                      {option.description}
                    </span>
                  ) : null}
                </span>
                {selected ? (
                  <span
                    className="text-brand-800 absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-white"
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-4 min-w-0">
        <legend className="text-ink flex w-full items-center justify-between gap-3 text-sm font-semibold">
          <span>추가로 확인할 시설</span>
          <span className="text-steel text-xs font-normal">선택 사항</span>
        </legend>
        <button
          type="button"
          onClick={() => selectNeedAndShowResults("accessible_toilet")}
          disabled={auth.loading}
          aria-pressed={experience.selectedNeedIds.includes("accessible_toilet")}
          aria-label="장애인 화장실: 장애인 화장실이 확인된 장소만 보기"
          aria-controls="home-recommendations"
          className={`mt-2 flex min-h-12 w-full items-center gap-2.5 rounded-xl border px-3 text-sm font-semibold transition-colors disabled:opacity-50 sm:w-64 ${
            experience.selectedNeedIds.includes("accessible_toilet")
              ? "border-brand-800 bg-brand-50 text-brand-900"
              : "border-hairline text-slate hover:border-brand-300 hover:bg-brand-50 bg-white"
          }`}
        >
          <Accessibility className="h-4 w-4" aria-hidden="true" />
          장애인 화장실
          {experience.selectedNeedIds.includes("accessible_toilet") ? (
            <Check className="ml-auto h-4 w-4" aria-hidden="true" />
          ) : null}
        </button>
      </fieldset>
    </section>
  );
}
