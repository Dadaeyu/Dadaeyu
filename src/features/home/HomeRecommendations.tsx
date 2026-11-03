"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  CircleAlert,
  Compass,
  RefreshCw
} from "lucide-react";
import { HomePlaceImage } from "@/features/home/HomePlaceImage";
import {
  HOME_NEED_OPTIONS,
  getConfirmedHomeEvidenceForNeeds,
  getHomeEvidenceStatus,
  getHomeRecommendationNeedIds,
  sortHomeEvidenceForNeeds,
  summarizeVisitInfo,
  type HomeAccessibilityEvidence,
  type HomeNeedId,
  type RankedHomePlace
} from "@/features/home/homeData";
import {
  splitHomeRecommendationPlaces,
  summarizeHomeEvidence
} from "@/features/home/homePresentation";
import type { HomeExperience } from "@/features/home/useHomeExperience";

export function HomeRecommendations({
  experience,
  easyMode,
  targetId = "home-recommendations"
}: {
  experience: HomeExperience;
  easyMode: boolean;
  targetId?: string;
}) {
  return (
    <div
      id={targetId}
      className={
        easyMode
          ? "border-hairline bg-surface-soft/70 scroll-mt-24 border-t px-4 pt-5 pb-5 sm:px-6 sm:pt-6 sm:pb-6"
          : "scroll-mt-24"
      }
    >
      <RecommendationResults experience={experience} easyMode={easyMode} />
    </div>
  );
}

function RecommendationResults({
  experience,
  easyMode
}: {
  experience: HomeExperience;
  easyMode: boolean;
}) {
  const hasVisiblePlaces = Boolean(experience.data?.places.length);

  if (experience.loadState === "loading" && !hasVisiblePlaces) {
    return <RecommendationsLoading easyMode={easyMode} />;
  }

  if (experience.loadState === "error") {
    return (
      <section className="surface-group p-5 sm:p-6" aria-labelledby="recommendation-error-title">
        <CircleAlert className="h-6 w-6 text-red-700 dark:text-red-400" aria-hidden="true" />
        <h2 id="recommendation-error-title" className="text-ink mt-3 text-lg font-semibold">
          다른 후보를 불러오지 못했어요
        </h2>
        <p className="text-steel mt-1 max-w-[52ch] text-sm leading-6">
          {experience.loadError ?? "연결을 확인한 뒤 다시 시도해 주세요."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={experience.retry}
            className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-[background-color,transform] active:scale-[0.98] motion-reduce:transform-none"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            다시 불러오기
          </button>
          <Link
            href="/map"
            className="border-hairline text-ink bg-background hover:bg-surface inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors"
          >
            지도에서 찾기
          </Link>
        </div>
      </section>
    );
  }

  if (experience.loadState === "empty" || !experience.data?.places.length) {
    return (
      <section className="surface-group p-5 sm:p-6" aria-labelledby="recommendation-empty-title">
        <Compass className="text-accent h-6 w-6" aria-hidden="true" />
        <h2 id="recommendation-empty-title" className="text-ink mt-3 text-lg font-semibold">
          조건을 모두 확인한 장소가 아직 없어요
        </h2>
        <p className="text-steel mt-1 max-w-[52ch] text-sm leading-6 break-keep">
          조건을 하나씩 줄이거나 지도에서 편의정보를 직접 비교해 보세요.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={experience.clearNeeds}
            className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-[background-color,transform] active:scale-[0.98] motion-reduce:transform-none"
          >
            조건 다시 고르기
          </button>
          <Link
            href="/map"
            className="border-hairline text-ink bg-background hover:bg-surface inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors"
          >
            지도에서 더 찾기
          </Link>
        </div>
      </section>
    );
  }

  return (
    <CuratedPlaces
      places={experience.data.places}
      experience={experience}
      isRefreshing={experience.isRefreshing}
      easyMode={easyMode}
    />
  );
}

function RecommendationsLoading({ easyMode }: { easyMode: boolean }) {
  return (
    <section
      className="surface-group p-5 sm:p-6"
      aria-labelledby="recommendation-title"
      aria-busy="true"
    >
      <SectionHeading id="recommendation-title" title="조건에 맞는 장소를 준비하고 있어요" />
      {easyMode ? (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 sm:gap-4" aria-hidden="true">
          {[0, 1, 2, 3].map((item) => (
            <RecommendationSkeletonCard key={item} />
          ))}
        </div>
      ) : (
        <div
          className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6"
          aria-hidden="true"
        >
          <div>
            <div className="bg-surface aspect-[16/10] animate-pulse rounded-2xl motion-reduce:animate-none lg:aspect-[16/9]" />
            <div className="mt-3 space-y-2">
              <div className="bg-surface h-3 w-1/3 animate-pulse rounded motion-reduce:animate-none" />
              <div className="bg-surface h-5 w-3/5 animate-pulse rounded motion-reduce:animate-none" />
              <div className="bg-surface h-7 w-2/5 animate-pulse rounded-full motion-reduce:animate-none" />
            </div>
          </div>
          <div className="divide-hairline divide-y">
            {[0, 1, 2].map((item) => (
              <div key={item} className="flex gap-3 py-3 first:pt-0">
                <div className="bg-surface size-[5.5rem] shrink-0 animate-pulse rounded-xl motion-reduce:animate-none" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="bg-surface h-4 w-2/3 animate-pulse rounded motion-reduce:animate-none" />
                  <div className="bg-surface h-3 w-1/2 animate-pulse rounded motion-reduce:animate-none" />
                  <div className="bg-surface h-6 w-2/5 animate-pulse rounded-full motion-reduce:animate-none" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <span className="sr-only" role="status">
        비교할 추천 장소를 불러오는 중입니다.
      </span>
    </section>
  );
}

function RecommendationSkeletonCard() {
  return (
    <div className="border-hairline overflow-hidden rounded-xl border bg-white">
      <div className="bg-surface aspect-[4/3] animate-pulse motion-reduce:animate-none sm:aspect-[16/9]" />
      <div className="space-y-3 p-3.5 sm:p-4">
        <div className="bg-surface h-5 w-4/5 animate-pulse rounded motion-reduce:animate-none" />
        <div className="bg-surface h-16 w-full animate-pulse rounded motion-reduce:animate-none" />
      </div>
    </div>
  );
}

function CuratedPlaces({
  places,
  experience,
  isRefreshing,
  easyMode
}: {
  places: RankedHomePlace[];
  experience: HomeExperience;
  isRefreshing: boolean;
  easyMode: boolean;
}) {
  const placesKey = places.map((place) => place.id).join("|");
  const selectedNeedsKey = getHomeRecommendationNeedIds(experience.selectedNeedIds).join("|");
  const [placeView, setPlaceView] = useState({
    placesKey: "",
    selectedNeedsKey: "",
    groupIndex: 0
  });
  const isCurrentPlaceView =
    placeView.placesKey === placesKey && placeView.selectedNeedsKey === selectedNeedsKey;
  const placeGroupIndex = isCurrentPlaceView ? placeView.groupIndex : 0;
  const groupSize = 4;
  const groupCount = Math.max(Math.ceil(places.length / groupSize), 1);
  const safeGroupIndex = Math.min(placeGroupIndex, groupCount - 1);
  const groupStartIndex = safeGroupIndex * groupSize;
  const displayPlaces = places.slice(groupStartIndex, groupStartIndex + groupSize);
  const hasMorePlaceGroups = places.length > groupSize;
  const hasEvidenceCondition = Boolean(selectedNeedsKey);
  const recommendationLayout = splitHomeRecommendationPlaces(displayPlaces);

  if (!displayPlaces.length) return null;

  const title = isRefreshing
    ? "선택한 도움에 맞는 장소를 확인하고 있어요"
    : `${getRecommendationTitle(experience.selectedNeedIds)} ${displayPlaces.length}곳`;
  const showNextPlaceGroup = () => {
    if (safeGroupIndex + 1 >= groupCount) {
      experience.refreshRecommendations();
      return;
    }
    setPlaceView({
      placesKey,
      selectedNeedsKey,
      groupIndex: safeGroupIndex + 1
    });
  };

  return (
    <section
      className="surface-group p-5 sm:p-6"
      aria-labelledby="recommendation-title"
      aria-busy={isRefreshing}
    >
      {isRefreshing ? (
        <span className="sr-only" role="status" aria-live="polite">
          선택한 조건으로 장소를 다시 정리하고 있습니다.
        </span>
      ) : null}
      <div className="flex items-center justify-between gap-3">
        <SectionHeading
          id="recommendation-title"
          title={title}
          easyMode={easyMode}
          description={
            easyMode
              ? undefined
              : hasEvidenceCondition
                ? "선택한 조건이 공개 정보에서 확인된 곳만 모았어요."
                : undefined
          }
        />
        {hasMorePlaceGroups ? (
          <button
            type="button"
            onClick={showNextPlaceGroup}
            disabled={isRefreshing}
            className={
              easyMode
                ? "border-hairline text-brand-800 hover:bg-brand-50 inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border bg-white px-3 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 sm:px-4"
                : "text-steel hover:text-ink hover:bg-surface -mr-2 inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-semibold whitespace-nowrap transition-colors disabled:cursor-wait disabled:opacity-60"
            }
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {isRefreshing ? "새 장소 찾는 중…" : "다른 장소 보기"}
            </span>
            <span className="sm:hidden">다른 장소</span>
          </button>
        ) : null}
      </div>

      {isRefreshing ? (
        <p className="bg-accent-soft text-accent-soft-foreground mt-3 inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold">
          <RefreshCw
            className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          고른 도움에 맞춰 장소를 다시 확인하고 있어요
        </p>
      ) : null}

      {easyMode ? (
        <div
          aria-hidden={isRefreshing || undefined}
          className={`mt-4 grid gap-2.5 transition-opacity duration-150 sm:grid-cols-2 sm:gap-4 ${
            isRefreshing ? "pointer-events-none opacity-60" : "opacity-100"
          }`}
        >
          {displayPlaces.map((place, index) => (
            <div key={place.id}>
              <CompactPlaceCard
                place={place}
                experience={experience}
                cardIndex={groupStartIndex + index}
                easyMode
                disabled={isRefreshing}
              />
            </div>
          ))}
        </div>
      ) : (
        <div
          aria-hidden={isRefreshing || undefined}
          className={`mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 transition-opacity duration-150 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6 ${
            isRefreshing ? "pointer-events-none opacity-60" : "opacity-100"
          }`}
        >
          {recommendationLayout.featured ? (
            <FeaturedPlaceCard
              place={recommendationLayout.featured}
              experience={experience}
              cardIndex={groupStartIndex}
              disabled={isRefreshing}
            />
          ) : null}
          {recommendationLayout.supporting.length ? (
            <div className="divide-hairline divide-y">
              {recommendationLayout.supporting.map((place, index) => (
                <SupportingPlaceCard
                  key={place.id}
                  place={place}
                  experience={experience}
                  cardIndex={groupStartIndex + index + 1}
                  disabled={isRefreshing}
                />
              ))}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

function FeaturedPlaceCard({
  place,
  experience,
  cardIndex,
  disabled
}: {
  place: RankedHomePlace;
  experience: HomeExperience;
  cardIndex: number;
  disabled: boolean;
}) {
  const visitInfo = summarizeVisitInfo(place);
  const fact = getPlaceDisplayFact(place, experience.selectedNeedIds, cardIndex);
  const titleId = `home-featured-place-${cardIndex}-title`;
  const descriptionId = `home-featured-place-${cardIndex}-description`;
  const meta = [place.category ?? "대전 여행", visitInfo].filter(Boolean).join(" · ");

  return (
    <article className="min-w-0">
      <button
        type="button"
        disabled={disabled}
        onClick={(event) => experience.openPlace(place, event.currentTarget)}
        className="group focus-visible:ring-accent/40 block w-full rounded-2xl text-left transition-transform focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:outline-none active:scale-[0.99] disabled:cursor-wait motion-reduce:transform-none"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <span className="bg-surface relative block aspect-[16/10] w-full overflow-hidden rounded-2xl lg:aspect-[16/9]">
          <HomePlaceImage
            src={place.imageUrl}
            alt={place.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none"
          />
          <span className="bg-accent text-accent-foreground absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold">
            가장 먼저 볼 곳
          </span>
        </span>

        <span className="mt-3 block min-w-0">
          <span className="text-stone block truncate text-[13px]">{meta}</span>
          <span
            id={titleId}
            className="text-ink mt-0.5 line-clamp-2 text-lg leading-snug font-semibold [overflow-wrap:anywhere] break-keep"
          >
            {place.title}
          </span>
          <PlaceJudgment fact={fact} />
          <span id={descriptionId} className="sr-only">
            {place.category ?? "대전 여행"}.{fact.label}. {fact.title}. {fact.detail}
          </span>
        </span>
      </button>
    </article>
  );
}

function SupportingPlaceCard({
  place,
  experience,
  cardIndex,
  disabled
}: {
  place: RankedHomePlace;
  experience: HomeExperience;
  cardIndex: number;
  disabled: boolean;
}) {
  const fact = getPlaceDisplayFact(place, experience.selectedNeedIds, cardIndex);
  const titleId = `home-supporting-place-${cardIndex}-title`;
  const descriptionId = `home-supporting-place-${cardIndex}-description`;
  const meta = [place.category ?? "대전 여행", place.address].filter(Boolean).join(" · ");

  return (
    <article className="min-w-0 py-3 first:pt-0 last:pb-0">
      <button
        type="button"
        disabled={disabled}
        onClick={(event) => experience.openPlace(place, event.currentTarget)}
        className="group focus-visible:ring-accent/40 hover:bg-surface-soft active:bg-surface -mx-2 flex w-[calc(100%+1rem)] min-w-0 items-start gap-3 rounded-2xl p-2 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-wait"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <span className="bg-surface relative block size-[5.5rem] shrink-0 overflow-hidden rounded-xl">
          <HomePlaceImage
            src={place.imageUrl}
            alt={place.title}
            compactFallback
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            id={titleId}
            className="text-ink line-clamp-2 text-base leading-snug font-semibold [overflow-wrap:anywhere] break-keep"
          >
            {place.title}
          </span>
          <span className="text-stone mt-0.5 block truncate text-[13px]">{meta}</span>
          <PlaceJudgment fact={fact} compact />
          <span id={descriptionId} className="sr-only">
            {fact.label}. {fact.title}. {fact.detail}
          </span>
        </span>
        <ChevronRight
          className="text-stone mt-1 h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
          aria-hidden="true"
        />
      </button>
    </article>
  );
}

/** 판단 배지(확인된 조건/정보) + 근거 한 줄. 화면 읽기는 각 카드의 sr-only 설명이 담당한다. */
function PlaceJudgment({
  fact,
  compact = false
}: {
  fact: ReturnType<typeof getPlaceDisplayFact>;
  compact?: boolean;
}) {
  return (
    <span className={`block min-w-0 ${compact ? "mt-1.5" : "mt-2"}`} aria-hidden="true">
      <span
        className={`inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
          fact.confirmed ? "bg-accent-soft text-accent-soft-foreground" : "bg-surface text-steel"
        }`}
      >
        {fact.confirmed ? (
          <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">{fact.title}</span>
      </span>
      {!compact ? (
        <span className="text-steel mt-1 block truncate text-[13px]">
          {fact.label} · {fact.detail}
        </span>
      ) : null}
    </span>
  );
}

function CompactPlaceCard({
  place,
  experience,
  cardIndex,
  easyMode,
  disabled
}: {
  place: RankedHomePlace;
  experience: HomeExperience;
  cardIndex: number;
  easyMode: boolean;
  disabled: boolean;
}) {
  const visitInfo = summarizeVisitInfo(place);
  const fact = getPlaceDisplayFact(place, experience.selectedNeedIds, cardIndex);
  const titleId = `home-place-${cardIndex}-title`;
  const descriptionId = `home-place-${cardIndex}-description`;

  return (
    <article className="h-full min-w-0">
      <button
        type="button"
        disabled={disabled}
        onClick={(event) => experience.openPlace(place, event.currentTarget)}
        className={`border-hairline group focus-visible:outline-brand-600 hover:border-brand-200 flex h-full w-full flex-col overflow-hidden rounded-xl border bg-white text-left shadow-[0_14px_32px_-30px_rgba(15,44,41,0.68)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-3 sm:min-h-[18rem] ${
          easyMode ? "rounded-2xl border-[3px] border-[#102A43] shadow-[0_6px_0_#102A43]" : ""
        }`}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <span className="bg-surface relative block aspect-[4/3] w-full shrink-0 overflow-hidden sm:aspect-[16/9] sm:h-auto sm:min-h-0 sm:w-full">
          <HomePlaceImage
            src={place.imageUrl}
            alt={place.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none"
          />
          <span className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-full border border-white/35 bg-black/55 px-2 py-1 text-[0.68rem] font-semibold text-white backdrop-blur-sm sm:bottom-2.5 sm:left-2.5 sm:px-2.5 sm:text-xs">
            {place.category ?? "대전 여행"}
          </span>
        </span>

        <span className={`flex min-w-0 flex-1 flex-col ${easyMode ? "p-5 sm:p-6" : "p-3 sm:p-4"}`}>
          <span
            id={titleId}
            className={`text-ink block leading-tight font-semibold [overflow-wrap:anywhere] ${
              easyMode ? "text-lg sm:text-xl" : "text-[0.98rem] sm:text-lg"
            }`}
          >
            {place.title}
          </span>
          <span
            className={`text-steel mt-1 block ${easyMode ? "text-base" : "text-xs sm:mt-1.5 sm:text-sm"}`}
          >
            {visitInfo ?? "대전에서 만나는 장소"}
          </span>

          <span
            className={`bg-brand-50/70 sm:bg-surface mt-2 block rounded-lg px-2.5 py-2 sm:mt-3 sm:p-3 ${
              easyMode ? "border-2 border-[#102A43]" : "sm:border-hairline sm:border"
            }`}
          >
            <span
              className={`text-brand-800 block font-semibold ${easyMode ? "text-base" : "text-[0.7rem] sm:text-xs"}`}
            >
              {fact.label}
            </span>
            <span
              className={`text-ink mt-0.5 line-clamp-2 font-semibold sm:mt-1 ${easyMode ? "text-lg" : "text-sm"}`}
            >
              {fact.title}
            </span>
            {!easyMode ? (
              <span className="text-steel mt-1 line-clamp-2 hidden text-xs leading-5 sm:block">
                {fact.detail}
              </span>
            ) : null}
          </span>

          <span
            className={`text-brand-800 mt-auto inline-flex items-center gap-1.5 pt-2 font-semibold sm:justify-between sm:pt-4 ${
              easyMode ? "min-h-12 text-lg" : "text-sm"
            }`}
          >
            방문 정보 보기
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
              aria-hidden="true"
            />
          </span>
          <span id={descriptionId} className="sr-only">
            {place.category ?? "대전 여행"}.{fact.label}. {fact.title}. {fact.detail}
          </span>
        </span>
      </button>
    </article>
  );
}

function getPlaceDisplayFact(
  place: RankedHomePlace,
  selectedNeedIds: readonly HomeNeedId[],
  cardIndex: number
) {
  const confirmedEvidence = getConfirmedHomeEvidenceForNeeds(place, selectedNeedIds);
  const hasStrictCondition = selectedNeedIds.length > 0;
  const evidencePool = hasStrictCondition ? confirmedEvidence : place.accessibility;
  const sortedEvidence = sortHomeEvidenceForNeeds(evidencePool, selectedNeedIds).filter(
    (item) => getHomeEvidenceStatus(item) === "available"
  );
  const matchedNeedLabels = place.matchedNeedIds.flatMap((needId) => {
    const option = HOME_NEED_OPTIONS.find((candidate) => candidate.id === needId);
    return option ? [option.label] : [];
  });
  const evidenceIndex = selectedNeedIds.length
    ? 0
    : cardIndex % Math.max(Math.min(sortedEvidence.length, 3), 1);
  const evidence = sortedEvidence[evidenceIndex];

  if (evidence) {
    return {
      confirmed: true,
      label: matchedNeedLabels.length ? "확인된 조건" : getEvidenceLabel(evidence),
      title: matchedNeedLabels.length ? matchedNeedLabels.join(" · ") : evidence.label,
      detail: matchedNeedLabels.length
        ? `${evidence.label}: ${summarizeHomeEvidence(evidence.value)}`
        : summarizeHomeEvidence(evidence.value)
    };
  }

  const visitInfo = summarizeVisitInfo(place);
  if (visitInfo) {
    return {
      confirmed: false,
      label: "운영 정보",
      title: visitInfo,
      detail: "방문 전 당일 운영 여부를 확인해 주세요."
    };
  }

  if (place.address) {
    return {
      confirmed: false,
      label: "주소 정보",
      title: "주소 확인 가능",
      detail: place.address
    };
  }

  return {
    confirmed: false,
    label: "방문 전 확인",
    title: "상세 정보 확인 필요",
    detail: "상세 화면에서 운영과 편의 정보를 확인해 주세요."
  };
}

function getEvidenceLabel(evidence: HomeAccessibilityEvidence) {
  if (
    [
      "braile_block",
      "audio_guide",
      "guide_human",
      "big_print",
      "braile_promotion",
      "guide_system",
      "blind_handicap_etc"
    ].includes(evidence.key)
  ) {
    return "시각 지원";
  }
  if (
    ["sign_guide", "video_guide", "hearing_room", "hearing_handicap_etc"].includes(evidence.key)
  ) {
    return "청각 지원";
  }
  if (
    ["stroller", "lactation_room", "baby_spare_chair", "infants_family_etc"].includes(evidence.key)
  ) {
    return "동반 편의";
  }
  if (evidence.key === "parking") return "주차 정보";
  if (evidence.key === "restroom") return "화장실 정보";
  return "이동·편의 정보";
}

function getRecommendationTitle(selectedNeedIds: readonly HomeNeedId[]) {
  if (selectedNeedIds.includes("step_free")) return "계단 없는 이동이 확인된 장소";
  if (selectedNeedIds.includes("visual_guidance")) return "시각 지원이 확인된 장소";
  if (selectedNeedIds.includes("hearing_guidance")) return "청각 지원이 확인된 장소";
  if (selectedNeedIds.includes("stroller_friendly")) return "유모차로 이동하기 좋은 장소";
  if (selectedNeedIds.includes("family_support")) return "영유아 편의가 확인된 장소";
  if (selectedNeedIds.includes("accessible_toilet")) return "장애인 화장실이 확인된 장소";
  return "지금 살펴볼 장소";
}

function SectionHeading({
  id,
  title,
  description,
  easyMode = false
}: {
  id: string;
  title: string;
  description?: string;
  easyMode?: boolean;
}) {
  return (
    <div className="min-w-0">
      <h2
        id={id}
        className={`text-ink leading-tight font-semibold ${
          easyMode ? "text-2xl sm:text-3xl" : "text-lg break-keep"
        }`}
      >
        {title}
      </h2>
      {description ? (
        <p className="text-stone mt-1 max-w-[46rem] text-[13px] leading-5 break-keep">
          {description}
        </p>
      ) : null}
    </div>
  );
}
