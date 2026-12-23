"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  CircleAlert,
  CircleHelp,
  Clock3,
  Compass,
  RefreshCw
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  AccessibilityStatusBadge,
  type AccessibilityBadgeStatus
} from "@/components/ui/AccessibilityStatusBadge";
import { HomePlaceImage } from "@/features/home/HomePlaceImage";
import {
  HOME_NEED_OPTIONS,
  getHomeEvidenceStatus,
  getHomeRecommendationNeedIds,
  sortHomeEvidenceForNeeds,
  summarizeVisitInfo,
  type HomeNeedId,
  type RankedHomePlace
} from "@/features/home/homeData";
import { splitHomeRecommendationPlaces } from "@/features/home/homePresentation";
import {
  getHomePlaceVerdict,
  getPlaceDisplayFact,
  type HomePlaceVerdict,
  type HomeVerdictTone
} from "@/features/home/homeVerdict";
import { useHomeNow } from "@/features/home/useHomeClock";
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
      <RecommendationNotice
        titleId="recommendation-error-title"
        tone="error"
        title="다른 후보를 불러오지 못했어요"
        description={experience.loadError ?? "연결을 확인한 뒤 다시 시도해 주세요."}
        easyMode={easyMode}
        primary={
          <button type="button" onClick={experience.retry} className={NOTICE_PRIMARY_CLASS}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            다시 불러오기
          </button>
        }
        secondary={
          <Link href="/map" className={NOTICE_SECONDARY_CLASS}>
            지도에서 찾기
          </Link>
        }
      />
    );
  }

  if (experience.loadState === "empty" || !experience.data?.places.length) {
    return (
      <RecommendationNotice
        titleId="recommendation-empty-title"
        tone="empty"
        title="고른 조건을 모두 갖춘 곳이 아직 없어요"
        description="조건을 하나 줄이거나 지도에서 편의정보를 직접 둘러보세요."
        easyMode={easyMode}
        primary={
          <button type="button" onClick={experience.clearNeeds} className={NOTICE_PRIMARY_CLASS}>
            조건 다시 고르기
          </button>
        }
        secondary={
          <Link href="/map" className={NOTICE_SECONDARY_CLASS}>
            지도에서 더 찾기
          </Link>
        }
      />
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
      <SectionHeading
        id="recommendation-title"
        title="조건에 맞는 장소를 준비하고 있어요"
        easyMode={easyMode}
      />
      {easyMode ? (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 sm:gap-4" aria-hidden="true">
          {[0, 1, 2, 3].map((item) => (
            <RecommendationSkeletonCard key={item} />
          ))}
        </div>
      ) : (
        <div
          className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6"
          aria-hidden="true"
        >
          <div>
            <div className="skeleton aspect-[16/10] rounded-2xl" />
            <div className="mt-3 space-y-2">
              <div className="skeleton h-3.5 w-1/3" />
              <div className="skeleton h-5 w-3/5" />
              <div className="skeleton h-6 w-2/5 rounded-md" />
            </div>
          </div>
          <div className="divide-hairline-soft divide-y">
            {[0, 1, 2].map((item) => (
              <div key={item} className="flex items-center gap-3.5 py-3 first:pt-0">
                <div className="skeleton size-16 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-4 w-2/3" />
                  <div className="skeleton h-3 w-1/2" />
                  <div className="skeleton h-5 w-1/3 rounded-md" />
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
  const now = useHomeNow();
  // 판단이 선 곳(오늘 방문 가능)을 큰 카드로 먼저 보여 준다. 같은 판단끼리는 추천 순서를 유지한다.
  const recommendationLayout = splitHomeRecommendationPlaces(
    easyMode
      ? displayPlaces
      : displayPlaces
          .map((place, index) => ({
            place,
            rank: VERDICT_RANK[
              getHomePlaceVerdict(place, experience.selectedNeedIds, groupStartIndex + index, now)
                .tone
            ],
            index
          }))
          .sort((a, b) => a.rank - b.rank || a.index - b.index)
          .map((entry) => entry.place)
  );

  if (!displayPlaces.length) return null;

  const title = isRefreshing
    ? "선택한 도움에 맞는 장소를 확인하고 있어요"
    : easyMode
      ? `${getRecommendationTitle(experience.selectedNeedIds)} ${displayPlaces.length}곳`
      : "지금 갈 만한 곳";
  const conditionLabels = getHomeRecommendationNeedIds(experience.selectedNeedIds).flatMap(
    (needId) => HOME_NEED_OPTIONS.find((option) => option.id === needId)?.label ?? []
  );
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
      className="surface-group @container p-5 sm:p-6"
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
                ? `${conditionLabels.join(" · ")} 확인된 ${displayPlaces.length}곳`
                : `편의 정보가 확인된 곳부터 ${displayPlaces.length}곳`
          }
        />
        <div className="flex shrink-0 items-center gap-2">
          {!easyMode && hasEvidenceCondition ? (
            <Link
              href="/course?tab=recommend"
              className="pressable bg-accent text-accent-foreground hover:bg-accent-hover focus-visible:ring-ring text-label inline-flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-full px-3.5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
            >
              AI 코스 만들기
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
          {hasMorePlaceGroups ? (
            <button
              type="button"
              onClick={showNextPlaceGroup}
              disabled={isRefreshing}
              className={
                easyMode
                  ? "border-hairline text-brand-800 hover:bg-brand-50 inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border bg-white px-3 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 sm:px-4"
                  : "pressable text-slate bg-surface hover:bg-elevated-pressed focus-visible:ring-ring text-label -mr-1 inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60"
              }
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin motion-reduce:animate-none" : ""}`}
                aria-hidden="true"
              />
              {easyMode ? (
                <>
                  <span className="hidden sm:inline">
                    {isRefreshing ? "새 장소 찾는 중…" : "다른 장소 보기"}
                  </span>
                  <span className="sm:hidden">다른 장소</span>
                </>
              ) : (
                <span>{isRefreshing ? "찾는 중" : "다른 장소"}</span>
              )}
            </button>
          ) : null}
        </div>
      </div>

      {isRefreshing ? (
        <p className="bg-accent-soft text-accent-soft-foreground text-label mt-3 inline-flex min-h-8 items-center gap-2 rounded-md px-2.5 font-semibold">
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
          className={`mt-4 grid grid-cols-[minmax(0,1fr)] gap-5 transition-opacity duration-150 @[44rem]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] @[44rem]:gap-6 ${
            isRefreshing ? "pointer-events-none opacity-60" : "opacity-100"
          }`}
        >
          {recommendationLayout.featured ? (
            <FeaturedPlaceCard
              place={recommendationLayout.featured}
              experience={experience}
              cardIndex={groupStartIndex}
              disabled={isRefreshing}
              now={now}
            />
          ) : null}
          {recommendationLayout.supporting.length ? (
            <div className="divide-hairline-soft -mx-2 divide-y lg:mx-0">
              {recommendationLayout.supporting.map((place, index) => (
                <SupportingPlaceCard
                  key={place.id}
                  place={place}
                  experience={experience}
                  cardIndex={groupStartIndex + index + 1}
                  disabled={isRefreshing}
                  now={now}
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
  disabled,
  now
}: {
  place: RankedHomePlace;
  experience: HomeExperience;
  cardIndex: number;
  disabled: boolean;
  now: Date | null;
}) {
  const verdict = getHomePlaceVerdict(place, experience.selectedNeedIds, cardIndex, now);
  const statusBadges = getPlaceStatusBadges(place, experience.selectedNeedIds, 4);
  const selectedCount = getHomeRecommendationNeedIds(experience.selectedNeedIds).length;
  const matchedCount = place.matchedNeedIds.length;
  const titleId = `home-featured-place-${cardIndex}-title`;
  const descriptionId = `home-featured-place-${cardIndex}-description`;

  return (
    <article className="min-w-0">
      <button
        type="button"
        disabled={disabled}
        onClick={(event) => experience.openPlace(place, event.currentTarget)}
        className="group pressable focus-visible:ring-ring block w-full rounded-2xl text-left focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:outline-none disabled:cursor-wait"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <span className="bg-surface relative block aspect-[16/10] w-full overflow-hidden rounded-2xl lg:aspect-[16/9]">
          <HomePlaceImage
            src={place.imageUrl}
            alt={place.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none"
          />
          <span className="bg-elevated/95 text-ink text-caption absolute top-3 left-3 rounded-md px-2 py-1 font-bold backdrop-blur-sm">
            {place.category ?? "대전 여행"}
          </span>
          {selectedCount > 0 && matchedCount > 0 ? (
            <span className="bg-primary text-primary-foreground text-caption tabular absolute top-3 right-3 rounded-md px-2 py-1 font-bold">
              내 조건 {matchedCount}/{selectedCount} 일치
            </span>
          ) : null}
        </span>

        <span className="mt-3.5 block min-w-0 px-0.5">
          <VerdictBadge verdict={verdict} />
          <span
            id={titleId}
            className="text-ink text-heading mt-1.5 line-clamp-2 [overflow-wrap:anywhere] break-keep"
          >
            {place.title}
          </span>
          <VerdictEvidence verdict={verdict} />
          {statusBadges.length > 0 ? (
            <span className="mt-3 flex flex-wrap gap-1.5" aria-label="무장애 편의 요약">
              {statusBadges.map((item) => (
                <AccessibilityStatusBadge
                  key={`${item.status}-${item.label}`}
                  status={item.status}
                  label={item.label}
                  size="sm"
                />
              ))}
            </span>
          ) : null}
          <span id={descriptionId} className="sr-only">
            {describeVerdict(place, verdict)}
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
  disabled,
  now
}: {
  place: RankedHomePlace;
  experience: HomeExperience;
  cardIndex: number;
  disabled: boolean;
  now: Date | null;
}) {
  const verdict = getHomePlaceVerdict(place, experience.selectedNeedIds, cardIndex, now);
  const statusBadges = getPlaceStatusBadges(place, experience.selectedNeedIds, 2);
  const titleId = `home-supporting-place-${cardIndex}-title`;
  const descriptionId = `home-supporting-place-${cardIndex}-description`;

  return (
    <article className="min-w-0 py-1.5 first:pt-0 last:pb-0">
      <button
        type="button"
        disabled={disabled}
        onClick={(event) => experience.openPlace(place, event.currentTarget)}
        className="group pressable-row focus-visible:ring-ring hover:bg-surface-soft flex w-full min-w-0 items-center gap-3.5 rounded-2xl p-2 text-left focus-visible:ring-2 focus-visible:outline-none disabled:cursor-wait"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <span className="bg-surface relative block size-[min(4.5rem,84px)] shrink-0 overflow-hidden rounded-xl">
          <HomePlaceImage
            src={place.imageUrl}
            alt={place.title}
            compactFallback
            className="h-full w-full object-cover"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <VerdictBadge verdict={verdict} compact />
          <span
            id={titleId}
            className="text-ink text-subheading mt-1 line-clamp-1 [overflow-wrap:anywhere] break-keep"
          >
            {place.title}
          </span>
          <VerdictEvidence verdict={verdict} compact />
          {statusBadges.length > 0 ? (
            <span className="mt-1.5 flex flex-wrap gap-1">
              {statusBadges.map((item) => (
                <AccessibilityStatusBadge
                  key={`${item.status}-${item.label}`}
                  status={item.status}
                  label={item.label}
                  size="xs"
                />
              ))}
            </span>
          ) : null}
          <span id={descriptionId} className="sr-only">
            {describeVerdict(place, verdict)}
          </span>
        </span>
        <ChevronRight className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
      </button>
    </article>
  );
}

const VERDICT_RANK: Record<HomeVerdictTone, number> = { go: 0, check: 1, unknown: 2 };

const VERDICT_STYLES: Record<HomeVerdictTone, { className: string; Icon: typeof BadgeCheck }> = {
  go: { className: "bg-accent-soft text-accent-soft-foreground", Icon: BadgeCheck },
  check: {
    className: "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200",
    Icon: CircleAlert
  },
  unknown: { className: "bg-surface text-slate", Icon: CircleHelp }
};

/** 판단 배지 — 카드에서 가장 먼저 읽히는 결론. 색과 아이콘·글자를 함께 쓴다. */
function VerdictBadge({
  verdict,
  compact = false
}: {
  verdict: HomePlaceVerdict;
  compact?: boolean;
}) {
  const { className, Icon } = VERDICT_STYLES[verdict.tone];
  return (
    <span
      className={`inline-flex w-fit max-w-full shrink-0 items-center gap-1 rounded-md font-bold ${
        compact ? "text-caption px-1.5 py-0.5" : "text-label px-2 py-1"
      } ${className}`}
      aria-hidden="true"
    >
      <Icon
        className={`${compact ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0`}
        strokeWidth={2.25}
        aria-hidden="true"
      />
      <span className="truncate">{verdict.label}</span>
    </span>
  );
}

/** 근거 한 줄 + 오늘 운영 상태. 화면 읽기는 각 카드의 sr-only 설명이 담당한다. */
function VerdictEvidence({
  verdict,
  compact = false
}: {
  verdict: HomePlaceVerdict;
  compact?: boolean;
}) {
  const open = verdict.openStatus;
  const timeText = open?.label ?? verdict.visitInfo;
  const timeTone =
    open?.state === "open" || open?.state === "always"
      ? "text-accent font-semibold"
      : open?.state === "closed_today" || open?.state === "closed_for_day"
        ? "text-red-700 dark:text-red-300 font-semibold"
        : "text-steel";

  return (
    <span className={`block min-w-0 ${compact ? "mt-0.5" : "mt-1.5"}`} aria-hidden="true">
      <span className="text-steel text-label block truncate">
        {verdict.evidence ?? "편의 정보가 아직 등록되지 않았어요"}
      </span>
      {timeText ? (
        <span className={`text-label tabular mt-0.5 flex min-w-0 items-center gap-1 ${timeTone}`}>
          <Clock3 className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
          <span className="truncate">{timeText}</span>
        </span>
      ) : null}
    </span>
  );
}

function describeVerdict(place: RankedHomePlace, verdict: HomePlaceVerdict) {
  return [
    place.category ?? "대전 여행",
    verdict.label,
    verdict.evidence,
    verdict.openStatus?.label ?? verdict.visitInfo
  ]
    .filter(Boolean)
    .join(". ");
}

const NOTICE_PRIMARY_CLASS =
  "pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-ring text-body inline-flex h-12 items-center justify-center gap-1.5 rounded-2xl px-5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";
const NOTICE_SECONDARY_CLASS =
  "pressable bg-surface text-ink hover:bg-elevated-pressed focus-visible:ring-ring text-body inline-flex h-12 items-center justify-center rounded-2xl px-5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

function RecommendationNotice({
  titleId,
  tone,
  title,
  description,
  primary,
  secondary,
  easyMode
}: {
  titleId: string;
  tone: "error" | "empty";
  title: string;
  description: string;
  primary: ReactNode;
  secondary: ReactNode;
  easyMode: boolean;
}) {
  if (!easyMode) {
    return (
      <section className="surface-group" aria-labelledby={titleId}>
        <h2 id={titleId} className="sr-only">
          {title}
        </h2>
        <EmptyState
          visual="mascot"
          tone={tone === "error" ? "error" : "default"}
          title={title}
          description={description}
          action={
            <>
              {primary}
              {secondary}
            </>
          }
        />
      </section>
    );
  }
  const Icon = tone === "error" ? CircleAlert : Compass;
  return (
    <section
      className="surface-group flex flex-col items-center px-5 py-8 text-center sm:p-10"
      aria-labelledby={titleId}
    >
      <span
        className={`grid size-12 place-items-center rounded-full ${
          tone === "error"
            ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
            : "bg-accent-soft text-accent-soft-foreground"
        }`}
        aria-hidden="true"
      >
        <Icon className="h-6 w-6" strokeWidth={2} />
      </span>
      <h2
        id={titleId}
        className={`text-ink mt-3 break-keep ${easyMode ? "text-2xl font-extrabold" : "text-subheading"}`}
      >
        {title}
      </h2>
      <p
        className={`text-steel mt-1 max-w-[40ch] break-keep ${easyMode ? "text-lg font-bold" : "text-label"}`}
      >
        {description}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {primary}
        {secondary}
      </div>
    </section>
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
          easyMode
            ? "border-easy-navy rounded-2xl border-[3px] shadow-[0_6px_0_var(--easy-ledge)]"
            : ""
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
          <span className="text-fixed-white absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-full border border-white/35 bg-black/55 px-2 py-1 text-xs font-semibold backdrop-blur-sm sm:bottom-2.5 sm:left-2.5 sm:px-2.5 sm:text-xs">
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
              easyMode ? "border-easy-navy border-2" : "sm:border-hairline sm:border"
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

function getPlaceStatusBadges(
  place: RankedHomePlace,
  selectedNeedIds: readonly HomeNeedId[],
  limit: number
): Array<{ status: AccessibilityBadgeStatus; label: string }> {
  const sorted = sortHomeEvidenceForNeeds(place.accessibility, selectedNeedIds);
  const result: Array<{ status: AccessibilityBadgeStatus; label: string }> = [];
  const seen = new Set<string>();

  for (const item of sorted) {
    const label = item.label.trim();
    if (!label || seen.has(label)) continue;
    const rawStatus = getHomeEvidenceStatus(item);
    const status: AccessibilityBadgeStatus =
      rawStatus === "available"
        ? "confirmed"
        : rawStatus === "unavailable"
          ? "restricted"
          : "unknown";
    seen.add(label);
    result.push({ status, label });
    if (result.length >= limit) break;
  }

  return result;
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
        className={`text-ink ${
          easyMode ? "text-2xl leading-tight font-semibold sm:text-3xl" : "text-heading break-keep"
        }`}
      >
        {title}
      </h2>
      {description ? (
        <p className="text-steel text-label mt-0.5 max-w-[46rem] font-normal break-keep">
          {description}
        </p>
      ) : null}
    </div>
  );
}
