"use client";

import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";
import { ArrowRight, Heart, Route, Star } from "lucide-react";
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

export function HomeDiscovery({ festivals, easyMode, onOpenFestival }: HomeDiscoveryProps) {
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
  }, []);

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
          : "border-hairline min-w-0 border-t pt-8"
      )}
      aria-labelledby="home-discovery-title"
    >
      <header className={easyMode ? "px-5 py-6 sm:px-8" : undefined}>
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
              : "text-ink text-xl font-bold tracking-[-0.01em]"
          )}
        >
          지금 대전에서 관심받는 여행
        </h2>
        {!easyMode ? (
          <p className="text-stone mt-1 text-[13px] leading-5 break-keep">
            이용자 반응과 다가오는 축제 소식이에요.
          </p>
        ) : null}
      </header>

      <div
        className={cx(
          "grid min-w-0 grid-cols-[minmax(0,1fr)]",
          easyMode ? "gap-5 bg-[#EEF4F7] px-3 py-4 sm:gap-6 sm:px-6 sm:py-6" : "mt-5 gap-8"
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
        easyMode && "rounded-3xl border-[3px] border-[#102A43] bg-white p-4 sm:p-6"
      )}
      aria-labelledby={titleId}
    >
      <SectionTitle
        id={titleId}
        title={isReviewSection ? "후기 좋은 장소" : "즐겨찾기 많은 장소"}
        description={isReviewSection ? "이용자 별점과 후기 기준" : "이용자 저장 수 기준"}
        easyMode={easyMode}
      />
      <div className={cx("mt-4", easyMode ? "grid gap-3" : SCROLLER_CLASS)}>
        {places.map((place, index) => (
          <Link
            key={place.id}
            href={buildHomePlaceMapHref({ id: place.id, title: place.name })}
            className={cx(
              "group focus-visible:outline-brand-600 text-left focus-visible:outline-2 focus-visible:outline-offset-3",
              !easyMode &&
                "focus-visible:ring-accent/40 block w-[42%] shrink-0 snap-start rounded-2xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:w-auto",
              easyMode &&
                "border-hairline hover:border-brand-200 bg-background min-h-16 overflow-hidden rounded-2xl border-[3px] border-[#102A43] bg-white shadow-[0_6px_0_#102A43] transition-colors"
            )}
          >
            <span
              className={cx(
                "bg-surface relative block w-full overflow-hidden",
                easyMode ? "aspect-[4/3]" : "aspect-[4/3] rounded-2xl"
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
            <span className={cx("min-w-0", easyMode ? "block p-5" : "mt-2 block")}>
              <span
                className={cx(
                  "text-ink line-clamp-2 text-[15px] leading-snug font-semibold break-keep",
                  easyMode && "text-2xl font-extrabold"
                )}
              >
                {place.name}
              </span>
              {!easyMode && place.address ? (
                <span className="text-stone mt-0.5 line-clamp-1 text-xs">{place.address}</span>
              ) : null}
              <span
                className={cx(
                  easyMode
                    ? "bg-brand-50 dark:bg-brand-50 mt-2 inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full px-2.5 text-base font-semibold text-[#102A43] sm:mt-3 dark:text-[#102A43]"
                    : "text-steel mt-1 inline-flex max-w-full items-center gap-1 text-xs font-medium tabular-nums"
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
                    <Heart className="text-steel h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate" aria-hidden="true">
                      즐겨찾기 {place.like_count}
                    </span>
                  </>
                )}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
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
          : "max-w-full min-w-0"
      )}
      aria-labelledby="home-course-title"
    >
      <SectionTitle
        id="home-course-title"
        title="인기 코스"
        description="후기·찜 반응이 좋은 공개 코스"
        easyMode={easyMode}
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
                : "border-hairline bg-background group hover:bg-surface-soft focus-visible:ring-accent/40 flex w-[82%] min-w-0 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border text-left transition-colors only:w-full focus-visible:ring-2 focus-visible:outline-none sm:w-auto",
              easyMode &&
                (courses.length === 1
                  ? "sm:grid-cols-[minmax(15rem,0.42fr)_1fr] lg:max-w-4xl"
                  : "sm:grid-cols-[minmax(12rem,0.8fr)_1fr]")
            )}
          >
            <span
              className={cx(
                "bg-surface relative block aspect-[4/3] w-full min-w-0 overflow-hidden",
                easyMode ? "sm:aspect-auto sm:h-full" : "aspect-[16/9]"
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
            <span className={cx("flex min-w-0 flex-1 flex-col", easyMode ? "p-5 sm:p-6" : "p-4")}>
              <span
                className={cx(
                  "text-ink line-clamp-2 text-base leading-snug font-semibold break-keep",
                  easyMode && "text-2xl font-extrabold"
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
                    : "text-steel mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium tabular-nums"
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
        easyMode ? "rounded-3xl border-[3px] border-[#102A43] bg-white p-4 sm:p-6" : "min-w-0"
      )}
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
    <ol className="text-stone mt-1 flex min-w-0 flex-wrap items-center gap-x-1 text-[13px] leading-5">
      {visiblePlaces.map((place, index) => (
        <li key={`${place.title}-${index}`} className="inline-flex min-w-0 items-center gap-1">
          {index > 0 ? (
            <span aria-hidden="true" className="text-muted">
              →
            </span>
          ) : null}
          <span className="max-w-[9rem] truncate">{place.title}</span>
        </li>
      ))}
    </ol>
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
      className={easyMode ? "min-w-0" : "w-[82%] min-w-0 shrink-0 snap-start only:w-full sm:w-auto"}
    >
      <button
        type="button"
        onClick={openFestival}
        className={cx(
          easyMode
            ? "border-hairline group hover:border-brand-200 focus-visible:outline-brand-600 block h-full w-full overflow-hidden rounded-2xl border-[3px] border-[#102A43] bg-white text-left shadow-[0_6px_0_#102A43] transition-colors focus-visible:outline-2 focus-visible:outline-offset-3"
            : "border-hairline bg-background group hover:bg-surface-soft focus-visible:ring-accent/40 flex h-full w-full flex-col overflow-hidden rounded-2xl border text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
        )}
      >
        <span
          className={cx(
            "bg-surface relative block aspect-[4/3] w-full overflow-hidden",
            easyMode ? "sm:aspect-[16/10]" : "aspect-[16/9]"
          )}
        >
          <HomePlaceImage
            src={festival.imageUrl}
            alt={festival.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none"
          />
        </span>
        <span className={cx("flex min-w-0 flex-1 flex-col", easyMode ? "p-5" : "p-4")}>
          <span
            className={cx(
              "text-accent text-xs font-semibold tabular-nums",
              easyMode && "text-base text-[#007A62] dark:text-[#007A62]"
            )}
          >
            {period}
          </span>
          <span
            className={cx(
              "text-ink mt-1 line-clamp-2 text-base leading-snug font-semibold break-keep",
              easyMode && "text-2xl font-extrabold"
            )}
          >
            {festival.title}
          </span>
          {!easyMode && festival.address ? (
            <span className="text-stone mt-0.5 line-clamp-1 text-[13px]">{festival.address}</span>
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
    <section aria-labelledby="home-discovery-loading-title" aria-busy="true">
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
              !easyMode && "w-[42%] shrink-0 sm:w-auto",
              easyMode &&
                "border-hairline overflow-hidden rounded-2xl border-[3px] border-[#102A43] bg-white"
            )}
          >
            <div
              className={cx(
                "bg-surface animate-pulse motion-reduce:animate-none",
                easyMode ? "aspect-[4/3]" : "aspect-[4/3] rounded-2xl"
              )}
            />
            <div className={cx("space-y-2", easyMode ? "p-5" : "pt-2")}>
              <div className="bg-surface h-4 w-4/5 animate-pulse rounded motion-reduce:animate-none" />
              <div className="bg-surface h-3 w-2/3 animate-pulse rounded motion-reduce:animate-none" />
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
      className="bg-surface text-steel rounded-xl px-4 py-3 text-[13px] leading-5 break-keep"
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
  easyMode
}: {
  id: string;
  title: string;
  description: string;
  easyMode: boolean;
}) {
  return (
    <div className="flex min-w-0 items-end justify-between gap-3">
      <div className="min-w-0">
        <h3
          id={id}
          className={cx(
            "text-ink leading-tight font-semibold",
            easyMode
              ? "inline-flex min-h-14 items-center rounded-2xl bg-[#102A43] px-4 text-2xl font-extrabold text-white sm:text-3xl"
              : "text-base"
          )}
        >
          {title}
        </h3>
        {!easyMode && description ? (
          <p className="text-stone mt-0.5 text-[13px] leading-5 break-keep">{description}</p>
        ) : null}
      </div>
    </div>
  );
}

function RankBadge({ rank }: { rank: number }) {
  return (
    <span className="text-fixed-white absolute top-2 left-2 grid size-6 place-items-center rounded-full bg-black/60 text-[0.68rem] font-semibold tabular-nums backdrop-blur-sm">
      {rank}
    </span>
  );
}

/** 모바일은 가로로 넘겨 보고, 넓은 화면은 격자로 펼친다. */
const SCROLLER_CLASS =
  "-mx-1 flex snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden";
const WIDE_SCROLLER_CLASS =
  "mt-4 -mx-1 flex min-w-0 snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden";

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as T;
}

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}
