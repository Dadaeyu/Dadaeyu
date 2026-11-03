"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import { ArrowRight, CalendarDays, ChevronRight, Heart, Route, Star } from "lucide-react";
import { HomePlaceImage } from "@/features/home/HomePlaceImage";
import type { RankedHomePlace } from "@/features/home/homeData";
import {
  formatHomeDiscoveryPeriod,
  getCourseDiscoveryTitle,
  pickFestivalPlaces,
  rankFavoritePlaces,
  rankReviewPlaces,
  rankSharedCourses,
  type HomeDiscoveryCourse,
  type HomeDiscoveryHotPlace,
  type RankedHomeDiscoveryCourse
} from "@/features/home/homeDiscoveryData";
import { buildHomePlaceMapHref, cleanHomePresentationText } from "@/features/home/homePresentation";

interface HomeDiscoveryProps {
  festivals: RankedHomePlace[];
  easyMode: boolean;
  onOpenFestival: (place: RankedHomePlace, trigger: HTMLElement) => void;
  /** 값이 바뀌면(당겨서 새로고침) 후기·코스 목록을 다시 불러온다. */
  refreshKey?: number;
}

type LoadState = "loading" | "ready";

interface DiscoveryState {
  loadState: LoadState;
  reviewPlaces: HomeDiscoveryHotPlace[];
  favoritePlaces: HomeDiscoveryHotPlace[];
  courses: RankedHomeDiscoveryCourse[];
  placesFailed: boolean;
  coursesFailed: boolean;
}

export function HomeDiscovery({
  festivals,
  easyMode,
  onOpenFestival,
  refreshKey = 0
}: HomeDiscoveryProps) {
  const [state, setState] = useState<DiscoveryState>({
    loadState: "loading",
    reviewPlaces: [],
    favoritePlaces: [],
    courses: [],
    placesFailed: false,
    coursesFailed: false
  });
  const visibleFestivals = pickFestivalPlaces(festivals);
  const showReviewPlaces = state.reviewPlaces.length > 0;
  const showFavoritePlaces = state.favoritePlaces.length > 0;
  const showCourses = state.courses.length > 0;
  const showLoading = state.loadState === "loading";

  useEffect(() => {
    const controller = new AbortController();

    async function loadDiscovery() {
      const [placeResult, courseResult] = await Promise.allSettled([
        fetchJson<{
          places?: Partial<HomeDiscoveryHotPlace>[];
          reviewPlaces?: Partial<HomeDiscoveryHotPlace>[];
          favoritePlaces?: Partial<HomeDiscoveryHotPlace>[];
        }>("/api/tourism/top-rated-places", controller.signal),
        fetchJson<{ items?: Partial<HomeDiscoveryCourse>[] }>(
          "/api/home/courses",
          controller.signal
        )
      ]);

      if (controller.signal.aborted) return;

      setState({
        loadState: "ready",
        reviewPlaces:
          placeResult.status === "fulfilled"
            ? rankReviewPlaces(placeResult.value.reviewPlaces ?? placeResult.value.places ?? [])
            : [],
        favoritePlaces:
          placeResult.status === "fulfilled"
            ? rankFavoritePlaces(placeResult.value.favoritePlaces ?? placeResult.value.places ?? [])
            : [],
        courses:
          courseResult.status === "fulfilled"
            ? rankSharedCourses(courseResult.value.items ?? [])
            : [],
        placesFailed: placeResult.status === "rejected",
        coursesFailed: courseResult.status === "rejected"
      });
    }

    void loadDiscovery();

    return () => controller.abort();
  }, [refreshKey]);

  const hasLoadFailure = state.placesFailed || state.coursesFailed;

  if (
    !showLoading &&
    !hasLoadFailure &&
    !showReviewPlaces &&
    !showFavoritePlaces &&
    !showCourses &&
    visibleFestivals.length === 0
  ) {
    return null;
  }

  return (
    <section
      className={cx(
        easyMode
          ? "overflow-hidden rounded-[1.75rem] border-[3px] border-[#102A43] bg-[#102A43]"
          : "min-w-0 pt-4"
      )}
      aria-labelledby="home-discovery-title"
    >
      <header className={easyMode ? "px-5 py-6 sm:px-8" : "px-1"}>
        {easyMode ? (
          <p className="inline-flex min-h-10 items-center rounded-full bg-[#FFD84D] px-4 text-base font-semibold text-[#102A43]">
            4 더 둘러보기
          </p>
        ) : null}
        <h2
          id="home-discovery-title"
          className={cx(
            "leading-tight font-semibold break-keep",
            easyMode
              ? "text-fixed-white mt-3 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl"
              : "text-ink text-title"
          )}
        >
          지금 대전에서 관심받는 여행
        </h2>
        {!easyMode ? (
          <p className="text-steel text-label mt-0.5 font-normal break-keep">
            이용자 반응과 다가오는 축제 소식
          </p>
        ) : null}
      </header>

      <div
        className={cx(
          "grid min-w-0 grid-cols-[minmax(0,1fr)]",
          easyMode ? "gap-5 bg-[#EEF4F7] px-3 py-4 sm:gap-6 sm:px-6 sm:py-6" : "mt-4 gap-3"
        )}
      >
        {showLoading ? <DiscoverySkeleton easyMode={easyMode} /> : null}
        {!showLoading && hasLoadFailure ? <DiscoveryLoadNotice /> : null}
        {!showLoading && showReviewPlaces ? (
          <PlaceSection places={state.reviewPlaces} kind="review" easyMode={easyMode} />
        ) : null}
        {!showLoading && showFavoritePlaces ? (
          <PlaceSection places={state.favoritePlaces} kind="favorite" easyMode={easyMode} />
        ) : null}
        {!showLoading && showCourses ? (
          <CourseSection courses={state.courses} easyMode={easyMode} />
        ) : null}
        {visibleFestivals.length > 0 ? (
          <FestivalSection
            festivals={visibleFestivals}
            easyMode={easyMode}
            onOpenFestival={onOpenFestival}
          />
        ) : null}
      </div>
    </section>
  );
}

function PlaceSection({
  places,
  kind,
  easyMode
}: {
  places: HomeDiscoveryHotPlace[];
  kind: "review" | "favorite";
  easyMode: boolean;
}) {
  const isReviewSection = kind === "review";
  const titleId = isReviewSection ? "home-review-places-title" : "home-favorite-places-title";

  return (
    <section
      className={cx(
        "min-w-0",
        easyMode
          ? "rounded-3xl border-[3px] border-[#102A43] bg-white p-4 sm:p-6"
          : "surface-group animate-rise py-5"
      )}
      style={easyMode ? undefined : staggerStyle(isReviewSection ? 0 : 1)}
      aria-labelledby={titleId}
    >
      <SectionTitle
        id={titleId}
        title={isReviewSection ? "후기 좋은 장소" : "즐겨찾기 많은 장소"}
        description={isReviewSection ? "이용자 별점과 후기 기준" : "이용자 저장 수 기준"}
        easyMode={easyMode}
        action={{ href: "/map", label: "전체보기", ariaLabel: "지도에서 장소 전체보기" }}
      />
      <div className={cx("mt-4", easyMode ? "grid gap-3" : SCROLLER_CLASS)}>
        {places.map((place, index) => (
          <Link
            key={place.id}
            href={buildHomePlaceMapHref({ id: place.id, title: place.name })}
            className={cx(
              "group focus-visible:outline-brand-600 text-left focus-visible:outline-2 focus-visible:outline-offset-3",
              !easyMode &&
                "pressable focus-visible:ring-ring block w-[8.75rem] rounded-2xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:w-[11rem] lg:w-[12.5rem]",
              easyMode &&
                "border-hairline hover:border-brand-200 bg-background min-h-16 overflow-hidden rounded-2xl border-[3px] border-[#102A43] bg-white shadow-[0_6px_0_#102A43] transition-colors"
            )}
          >
            <span
              className={cx(
                "bg-surface relative block w-full overflow-hidden",
                easyMode ? "aspect-[4/3]" : "aspect-square rounded-2xl"
              )}
            >
              <HomePlaceImage
                src={place.image || null}
                alt={place.name}
                compactFallback={!easyMode}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none"
              />
              <RankBadge rank={index + 1} />
            </span>
            <span className={cx("min-w-0", easyMode ? "block p-5" : "mt-2.5 block px-0.5")}>
              <span
                className={cx(
                  "text-ink line-clamp-2 break-keep",
                  easyMode ? "text-2xl leading-snug font-extrabold" : "text-body font-semibold"
                )}
              >
                {place.name}
              </span>
              {!easyMode && place.address ? (
                <span className="text-steel text-caption mt-0.5 line-clamp-1">
                  {shortenAddress(place.address)}
                </span>
              ) : null}
              <span
                className={cx(
                  easyMode
                    ? "bg-brand-50 dark:bg-brand-50 mt-2 inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full px-2.5 text-base font-semibold text-[#102A43] sm:mt-3 dark:text-[#102A43]"
                    : "text-slate text-caption tabular mt-1 inline-flex max-w-full items-center gap-1 font-semibold"
                )}
                role="img"
                aria-label={
                  isReviewSection
                    ? place.average_rating != null
                      ? `평점 ${place.average_rating.toFixed(1)}점, 후기 ${place.review_count}개`
                      : `평점 없음, 후기 ${place.review_count}개`
                    : `즐겨찾기 ${place.like_count}개`
                }
              >
                {isReviewSection ? (
                  <>
                    <Star
                      className="fill-gold-400 text-gold-400 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate" aria-hidden="true">
                      {place.average_rating != null
                        ? `${place.average_rating.toFixed(1)} · 후기 ${place.review_count}`
                        : `후기 ${place.review_count}`}
                    </span>
                  </>
                ) : (
                  <>
                    <Heart
                      className="h-3.5 w-3.5 shrink-0 fill-red-500 text-red-500"
                      aria-hidden="true"
                    />
                    <span className="truncate" aria-hidden="true">
                      즐겨찾기 {place.like_count}
                    </span>
                  </>
                )}
              </span>
            </span>
          </Link>
        ))}
        {!easyMode ? (
          <MoreCard
            href="/map"
            label="지도에서 더 보기"
            className="aspect-square w-[8.75rem] sm:w-[11rem] lg:w-[12.5rem]"
          />
        ) : null}
      </div>
    </section>
  );
}

/** 가로 스크롤 줄 끝의 "더보기" 카드. */
function MoreCard({ href, label, className }: { href: string; label: string; className: string }) {
  return (
    <Link
      href={href}
      className={cx(
        "pressable bg-surface text-slate hover:bg-elevated-pressed focus-visible:ring-ring text-label flex shrink-0 flex-col items-center justify-center gap-2 rounded-2xl font-semibold focus-visible:ring-2 focus-visible:outline-none",
        className
      )}
    >
      <span className="bg-elevated grid size-10 place-items-center rounded-full" aria-hidden="true">
        <ChevronRight className="h-5 w-5" />
      </span>
      {label}
    </Link>
  );
}

function CourseSection({
  courses,
  easyMode
}: {
  courses: RankedHomeDiscoveryCourse[];
  easyMode: boolean;
}) {
  return (
    <section
      className={cx(
        easyMode
          ? "border-hairline max-w-full min-w-0 overflow-hidden rounded-3xl border-[3px] border-[#102A43] bg-white p-4 sm:p-6"
          : "surface-group animate-rise max-w-full min-w-0 py-5"
      )}
      style={easyMode ? undefined : staggerStyle(2)}
      aria-labelledby="home-course-title"
    >
      <SectionTitle
        id="home-course-title"
        title="인기 코스"
        description="후기·찜 반응이 좋은 공개 코스"
        easyMode={easyMode}
        action={{ href: "/course", label: "전체보기", ariaLabel: "공개 코스 전체보기" }}
      />
      <div
        className={cx(
          easyMode
            ? cx("mt-5 grid min-w-0 gap-4 sm:gap-5", courses.length > 1 && "lg:grid-cols-2")
            : WIDE_SCROLLER_CLASS
        )}
      >
        {courses.map((course, index) => (
          <Link
            key={course.course_id}
            href={`/course/${course.course_id}`}
            className={cx(
              easyMode
                ? "border-brand-100 group hover:border-brand-300 focus-visible:outline-brand-600 grid min-h-16 w-full min-w-0 overflow-hidden rounded-2xl border-[3px] border-[#102A43] bg-white text-left shadow-[0_6px_0_#102A43] transition-colors focus-visible:outline-2 focus-visible:outline-offset-3"
                : "group pressable focus-visible:ring-ring flex w-[15.5rem] min-w-0 flex-col rounded-2xl text-left only:w-full focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none lg:w-[19rem] lg:only:w-[24rem]",
              easyMode &&
                (courses.length === 1
                  ? "sm:grid-cols-[minmax(15rem,0.42fr)_1fr] lg:max-w-4xl"
                  : "sm:grid-cols-[minmax(12rem,0.8fr)_1fr]")
            )}
          >
            <span
              className={cx(
                "bg-surface relative block aspect-[4/3] w-full min-w-0 overflow-hidden",
                easyMode ? "sm:aspect-auto sm:h-full" : "aspect-[16/10] rounded-2xl"
              )}
            >
              <HomePlaceImage
                src={course.discoveryImage}
                fallbackSources={course.places.map((place) => place.firstimage)}
                alt={getCourseDiscoveryTitle(course)}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none"
              />
              <RankBadge rank={index + 1} />
            </span>
            <span
              className={cx(
                "flex min-w-0 flex-1 flex-col",
                easyMode ? "p-5 sm:p-6" : "px-0.5 pt-3"
              )}
            >
              <span
                className={cx(
                  "text-ink line-clamp-2 break-keep",
                  easyMode ? "text-2xl leading-snug font-extrabold" : "text-subheading"
                )}
              >
                {getCourseDiscoveryTitle(course)}
              </span>
              {!easyMode ? (
                <>
                  <CoursePlaceTrail course={course} />
                </>
              ) : null}
              <span
                className={cx(
                  easyMode
                    ? "mt-3 flex flex-wrap gap-2 text-base font-semibold text-[#102A43] dark:text-[#102A43]"
                    : "text-slate text-caption tabular mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 font-semibold"
                )}
              >
                <span
                  className={cx(
                    "inline-flex items-center gap-1",
                    easyMode && "border-hairline bg-background rounded-full border px-2.5 py-1"
                  )}
                  role="img"
                  aria-label={`찜 ${course.like_count}개`}
                >
                  <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                  <span aria-hidden="true">{course.like_count}</span>
                </span>
                <span
                  className={cx(
                    "inline-flex items-center gap-1",
                    easyMode && "border-hairline bg-background rounded-full border px-2.5 py-1"
                  )}
                  role="img"
                  aria-label={`평점 ${course.average_rating.toFixed(1)}점${
                    course.review_count ? `, 후기 ${course.review_count}개` : ""
                  }`}
                >
                  <Star className="h-3.5 w-3.5" aria-hidden="true" />
                  <span aria-hidden="true">
                    {course.average_rating.toFixed(1)}
                    {course.review_count ? ` · 후기 ${course.review_count}` : ""}
                  </span>
                </span>
                <span
                  className={cx(
                    "inline-flex items-center gap-1",
                    easyMode && "border-hairline bg-background rounded-full border px-2.5 py-1"
                  )}
                  role="img"
                  aria-label={`장소 ${course.place_count || course.places.length}곳`}
                >
                  <Route className="h-3.5 w-3.5" aria-hidden="true" />
                  <span aria-hidden="true">{course.place_count || course.places.length}곳</span>
                </span>
              </span>
              <span
                className={cx(
                  easyMode
                    ? "mt-auto inline-flex min-h-12 items-center justify-end gap-2 pt-4 text-lg font-semibold text-[#007A62] dark:text-[#007A62]"
                    : "sr-only"
                )}
              >
                코스 보기
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />
              </span>
            </span>
          </Link>
        ))}
        {!easyMode && courses.length > 1 ? (
          <MoreCard href="/course" label="코스 더 보기" className="aspect-[16/10] w-[10rem]" />
        ) : null}
      </div>
    </section>
  );
}

function FestivalSection({
  festivals,
  easyMode,
  onOpenFestival
}: {
  festivals: RankedHomePlace[];
  easyMode: boolean;
  onOpenFestival: (place: RankedHomePlace, trigger: HTMLElement) => void;
}) {
  return (
    <section
      className={cx(
        easyMode
          ? "rounded-3xl border-[3px] border-[#102A43] bg-white p-4 sm:p-6"
          : "surface-group animate-rise min-w-0 py-5"
      )}
      style={easyMode ? undefined : staggerStyle(3)}
      aria-labelledby="home-festival-title"
    >
      <SectionTitle
        id="home-festival-title"
        title="다가오는 대전 축제"
        description="진행 중이거나 곧 시작하는 축제"
        easyMode={easyMode}
      />
      <div className={cx(easyMode ? "mt-5 grid gap-4 sm:gap-5" : WIDE_SCROLLER_CLASS)}>
        {festivals.map((festival) => (
          <FestivalCard
            key={festival.id}
            festival={festival}
            easyMode={easyMode}
            onOpenFestival={onOpenFestival}
          />
        ))}
      </div>
    </section>
  );
}

function CoursePlaceTrail({ course }: { course: RankedHomeDiscoveryCourse }) {
  const visiblePlaces = course.places.filter((place) => place.title).slice(0, 4);
  if (visiblePlaces.length === 0) return null;

  return (
    <span className="text-steel text-label mt-0.5 block truncate">
      {visiblePlaces.map((place) => place.title).join(" · ")}
    </span>
  );
}

function FestivalCard({
  festival,
  easyMode,
  onOpenFestival
}: {
  festival: RankedHomePlace;
  easyMode: boolean;
  onOpenFestival: (place: RankedHomePlace, trigger: HTMLElement) => void;
}) {
  const period = formatHomeDiscoveryPeriod(festival.eventStartDate, festival.eventEndDate);
  const overview = cleanHomePresentationText(festival.overview, { maxLength: 160 });

  function openFestival(event: MouseEvent<HTMLButtonElement>) {
    onOpenFestival(festival, event.currentTarget);
  }

  return (
    <article
      className={
        easyMode ? "min-w-0" : "w-[15.5rem] min-w-0 only:w-full lg:w-[19rem] lg:only:w-[24rem]"
      }
    >
      <button
        type="button"
        onClick={openFestival}
        className={cx(
          easyMode
            ? "border-hairline group hover:border-brand-200 focus-visible:outline-brand-600 block h-full w-full overflow-hidden rounded-2xl border-[3px] border-[#102A43] bg-white text-left shadow-[0_6px_0_#102A43] transition-colors focus-visible:outline-2 focus-visible:outline-offset-3"
            : "group pressable focus-visible:ring-ring flex h-full w-full flex-col rounded-2xl text-left focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        )}
      >
        <span
          className={cx(
            "bg-surface relative block aspect-[4/3] w-full overflow-hidden",
            easyMode ? "sm:aspect-[16/10]" : "aspect-[16/10] rounded-2xl"
          )}
        >
          <HomePlaceImage
            src={festival.imageUrl}
            alt={festival.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none"
          />
        </span>
        <span className={cx("flex min-w-0 flex-1 flex-col", easyMode ? "p-5" : "px-0.5 pt-3")}>
          <span
            className={cx(
              easyMode
                ? "text-accent text-base font-semibold text-[#007A62] tabular-nums dark:text-[#007A62]"
                : "bg-accent-soft text-accent-soft-foreground text-caption tabular inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 font-bold"
            )}
          >
            {!easyMode ? <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> : null}
            {period}
          </span>
          <span
            className={cx(
              "text-ink mt-1.5 line-clamp-2 break-keep",
              easyMode ? "text-2xl leading-snug font-extrabold" : "text-subheading"
            )}
          >
            {festival.title}
          </span>
          {!easyMode && festival.address ? (
            <span className="text-steel text-label mt-0.5 line-clamp-1">
              {shortenAddress(festival.address)}
            </span>
          ) : null}
          {!easyMode && overview ? <span className="sr-only">{overview}</span> : null}
          <span
            className={cx(
              easyMode
                ? "mt-auto inline-flex min-h-12 items-center gap-1 pt-2 text-lg font-semibold text-[#007A62] dark:text-[#007A62]"
                : "sr-only"
            )}
          >
            행사 정보
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />
          </span>
        </span>
      </button>
    </article>
  );
}

function DiscoverySkeleton({ easyMode }: { easyMode: boolean }) {
  return (
    <section
      className={easyMode ? undefined : "surface-group py-5"}
      aria-labelledby="home-discovery-loading-title"
      aria-busy="true"
    >
      <SectionTitle
        id="home-discovery-loading-title"
        title="요즘 반응을 확인 중"
        description=""
        easyMode={easyMode}
      />
      <div className={cx("mt-4", easyMode ? "grid gap-3" : SCROLLER_CLASS)} aria-hidden="true">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className={cx(
              !easyMode && "w-[8.75rem] sm:w-[11rem] lg:w-[12.5rem]",
              easyMode &&
                "border-hairline overflow-hidden rounded-2xl border-[3px] border-[#102A43] bg-white"
            )}
          >
            <div
              className={cx(
                easyMode
                  ? "bg-surface aspect-[4/3] animate-pulse motion-reduce:animate-none"
                  : "skeleton aspect-square rounded-2xl"
              )}
            />
            <div className={cx("space-y-2", easyMode ? "p-5" : "pt-2.5")}>
              <div
                className={
                  easyMode
                    ? "bg-surface h-4 w-4/5 animate-pulse rounded motion-reduce:animate-none"
                    : "skeleton h-4 w-4/5"
                }
              />
              <div
                className={
                  easyMode
                    ? "bg-surface h-3 w-2/3 animate-pulse rounded motion-reduce:animate-none"
                    : "skeleton h-3 w-2/3"
                }
              />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only" role="status">
        홈 발견 목록을 불러오는 중입니다.
      </span>
    </section>
  );
}

function DiscoveryLoadNotice() {
  return (
    <p
      className="bg-elevated text-steel text-label rounded-2xl px-5 py-3.5 break-keep"
      role="status"
    >
      일부 둘러보기 정보를 불러오지 못했어요. 확인된 장소와 축제 정보는 계속 볼 수 있어요.
    </p>
  );
}

function SectionTitle({
  id,
  title,
  description,
  easyMode,
  action
}: {
  id: string;
  title: string;
  description: string;
  easyMode: boolean;
  action?: { href: string; label: string; ariaLabel: string };
}) {
  return (
    <div className={cx("flex min-w-0 items-start justify-between gap-3", !easyMode && "px-5")}>
      <div className="min-w-0">
        <h3
          id={id}
          className={cx(
            "text-ink",
            easyMode
              ? "inline-flex min-h-14 items-center rounded-2xl bg-[#102A43] px-4 text-2xl leading-tight font-extrabold text-white sm:text-3xl"
              : "text-heading"
          )}
        >
          {title}
        </h3>
        {!easyMode && description ? (
          <p className="text-steel text-label mt-0.5 font-normal break-keep">{description}</p>
        ) : null}
      </div>
      {!easyMode && action ? (
        <Link
          href={action.href}
          aria-label={action.ariaLabel}
          className="text-steel hover:text-ink focus-visible:ring-ring text-label -mt-2.5 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-xl px-2 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
        >
          {action.label}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

function RankBadge({ rank }: { rank: number }) {
  return (
    <span className="text-fixed-white text-caption tabular absolute top-2 left-2 grid size-6 place-items-center rounded-lg bg-black/55 font-bold backdrop-blur-sm">
      {rank}
    </span>
  );
}

/** 그룹 카드 가장자리까지 이어지는 가로 스냅 스크롤. */
const SCROLLER_CLASS = "scroll-row gap-3 scroll-px-5 px-5 pb-0.5";
const WIDE_SCROLLER_CLASS = "scroll-row mt-4 min-w-0 gap-3 scroll-px-5 px-5 pb-0.5";

function staggerStyle(index: number) {
  return { "--stagger": index } as CSSProperties;
}

/** "대전광역시 중구 사정공원로 70" → "중구 사정공원로 70" — 좁은 카드에서 구 이름부터 보이게 한다. */
function shortenAddress(address: string) {
  return address.replace(/^대전(광역시)?\s*/u, "");
}

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as T;
}

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}
