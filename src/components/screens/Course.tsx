"use client";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
  useSyncExternalStore,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type CSSProperties,
  type ReactNode
} from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import dynamic from "next/dynamic";
import type { MapMarker, MapPathSegment } from "@/components/KakaoMap";
import { useAuth } from "@/context/AuthContext";
import {
  Plus,
  Sparkles,
  Heart,
  Share2,
  SlidersHorizontal,
  ChevronDown,
  Star,
  X,
  ChevronUp,
  ChevronRight,
  Trash2,
  Check,
  Pencil,
  ShieldCheck,
  RotateCcw,
  Navigation,
  Footprints,
  Car,
  Bus,
  MoreVertical,
  Palette,
  LocateFixed,
  ZoomIn,
  Route,
  CalendarDays,
  MapPin,
  CircleCheck,
  CircleHelp,
  TriangleAlert
} from "lucide-react";
import { Filters, DEFAULT_FILTERS, FilterFields, useFilters } from "@/components/PlaceFilters";
import type { SearchPlace } from "@/lib/search/kakaoSearch";
import { usePlaceSearch, type TourismDetail } from "@/hooks/usePlaceSearch";
import { usePlaceRouteGuide } from "@/hooks/usePlaceRouteGuide";
import { parseCommunityPostReturnPath } from "@/lib/navigation/returnPath";
import {
  getCategoryColor,
  LCLSSYSTM1_COLORS,
  LCLSSYSTM1_LABELS
} from "@/lib/search/categoryColors";
import { useMyLocation } from "@/hooks/useMyLocation";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { shareToKakaoTalk } from "@/lib/kakao/loadKakaoShare";
import { fetchSharedCourses, type CourseSort } from "@/lib/supabase/courses";
import type { TourismSharedCourse } from "@/lib/supabase/types";
import { Select } from "@/components/ui/Select";
import { DateField } from "@/components/ui/DateField";
import { SwitchTrack } from "@/components/ui/Switch";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import { Mascot } from "@/components/ui/Mascot";
import { EmptyState } from "@/components/ui/EmptyState";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import { haptic } from "@/lib/haptics";
import {
  COURSE_ACCESS_FIELDS,
  COURSE_VERDICT_TEXT,
  STOP_VERDICT_LABEL,
  evaluateStopAccessibility,
  stopAccessibilitySpokenLabel,
  summarizeCourse,
  type CourseAccessFields,
  type CourseSummary,
  type StopAccessibility,
  type SummaryStop
} from "@/lib/course/summary";

// 공유/내 코스 목록 정렬 — 등록일/제목/별점 각각 오름·내림차순.
const COURSE_SORT_OPTIONS: { value: CourseSort; label: string }[] = [
  { value: "registtime_desc", label: "등록일 최신순" },
  { value: "registtime_asc", label: "등록일 오래된순" },
  { value: "title_asc", label: "제목 오름차순" },
  { value: "title_desc", label: "제목 내림차순" },
  { value: "rating_desc", label: "별점 높은순" },
  { value: "rating_asc", label: "별점 낮은순" }
];
const DEFAULT_COURSE_SORT: CourseSort = "registtime_desc";
import { requireLoginOrRedirect } from "@/lib/auth/require-login-redirect";
import {
  fetchDirectionsForStops,
  formatRouteDistance,
  formatRouteDuration,
  formatRouteTollFare,
  openKakaoMapRoute,
  pickRouteOption,
  buildRoutePathFromOption,
  type RouteMode,
  type RouteOption
} from "@/lib/kakao/directions";
import RouteOptionPicker from "@/components/search/RouteOptionPicker";
import TrafficLegend from "@/components/search/TrafficLegend";
import { DaiyuCompactLoading } from "@/components/loading/DaiyuLoading";
import { useAccessibility } from "@/context/AccessibilityContext";
import {
  adjustSlotForStart,
  defaultSlotAfter,
  describeScheduleIssues,
  endHourOptions,
  findScheduleIssues,
  isValidHourRange,
  startHourOptions
} from "@/lib/course/schedule";
import { buildCourseCardSpokenLabel, spokenDate } from "@/lib/course/speech";
import {
  buildCourseLegs,
  buildKakaoTransitWebUrl,
  formatStraightDistance,
  transitLegSpokenLabel
} from "@/lib/course/transit";
import { resolveRecommendedCoursePeriod } from "@/lib/course/recommendPeriod";
import { formatCourseAuthorName, formatCourseDateRange } from "@/lib/course/display";
import {
  buildCoursePreviewStops,
  normalizeCourseImage,
  pickCollageImages,
  summarizeRouteStops,
  type CoursePreviewDetailRow,
  type CoursePreviewPlaceRow,
  type CoursePreviewStop
} from "@/lib/course/preview";
import { HOME_IMAGE_QUALITY, resolveHomeImageDelivery } from "@/features/home/homeImage";
import { useFilterOptions } from "@/lib/filterOptions";

// Day(일정)별 마커·경로선 색상 — Day 순서대로 순환 배정. 마커와 경로선이 같은 팔레트를 써야
// "이 색 마커들이 이 색 선으로 이어진 게 같은 Day"라는 게 지도에서 바로 보인다.
const DAY_LINE_COLORS = [
  "#16a34a",
  "#2563eb",
  "#dc2626",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#db2777"
];

// 코스 상세 행동 타일 — 아이콘 위 · 라벨 아래, 같은 폭.
const detailTileClass =
  "pressable focus-visible:ring-ring text-caption flex min-h-[4.75rem] min-w-0 flex-col py-2 items-center justify-center gap-1.5 rounded-2xl px-1 text-center font-semibold break-keep focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60";

const KakaoMap = dynamic(() => import("@/components/KakaoMap"), { ssr: false });
const PlaceSearchSidebar = dynamic(() => import("@/components/search/PlaceSearchSidebar"));
const TourismDetailPanel = dynamic(() => import("@/components/search/TourismDetailPanel"));

// 코스 편집 중 화면에 들고 있는 편집용 상태 타입 (실제 저장은 tb_course/tb_course_detail 직접 CRUD).
interface CoursePlace {
  id: number; // 코스 내 행 식별용 로컬 id
  name: string;
  startHour: number; // 0~23 (분 없음)
  endHour: number; // 0~23 (분 없음)
  placeId?: number; // tb_course_detail.place_id 로 저장되는 원본 장소 id
  lat?: number; // 장소 검색으로 추가된 경우의 좌표 (지도 마커·경로선 표시용)
  lng?: number;
  contentId?: string; // tb_place.contentid (TourAPI id, 관리자 등록 장소는 "a" 접두 문자열) — /api/tourism/detail 조회용. placeId(내부 PK)와는 다른 값.
  categoryCode?: string | null; // tb_place.lclssystm1 — 지도/장소목록의 테마별 색상에 쓴다.
  image?: string | null; // tb_place.firstimage — 일정 타임라인 썸네일(보기 전용, 저장하지 않음)
}

interface CourseDay {
  day: number;
  places: CoursePlace[];
}

interface MyCourse {
  id: number;
  title: string;
  duration: string;
  isPrivate: boolean;
  rating: number;
  likes: number;
  tags: string[];
  days: CourseDay[];
  startDate?: string; // 시작일 (DB: startdate)
  endDate?: string; // 종료일 (DB: enddate)
}

// 구(gu) 코드에 딸린 동 목록 — 공유/추천/내 코스 필터가 같은 방식으로 쓴다. 불러온 결과를 어느
// 구의 것인지와 함께 들고 있다가, 지금 고른 구와 같을 때만 돌려준다(구를 비우면 자동으로 빈 목록).
function useDongOptions(guCode: string): string[] {
  const [loaded, setLoaded] = useState<{ gu: string; options: string[] }>({ gu: "", options: [] });
  useEffect(() => {
    if (!guCode) return;
    let active = true;
    fetch(`/api/area-code/dong?gu=${encodeURIComponent(guCode)}`)
      .then((r) => r.json())
      .then((data) => {
        if (active) setLoaded({ gu: guCode, options: Array.isArray(data) ? data : [] });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [guCode]);
  return guCode && loaded.gu === guCode ? loaded.options : [];
}

// 음성 읽어주기가 켜진 상태에서 모바일은 카카오맵 앱/페이지로 바로 넘어가면서 방금 시작한
// "카카오맵에서 안내 시작" 읽기가 중간에 끊긴다. 읽기가 끝날 때까지(최대 maxMs) 기다렸다가 넘어간다.
function waitForSpeechToFinish(maxMs = 3000): Promise<void> {
  if (typeof window === "undefined" || !window.speechSynthesis) return Promise.resolve();
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const tick = () => {
      const synth = window.speechSynthesis;
      if ((!synth.speaking && !synth.pending) || Date.now() - startedAt >= maxMs) {
        resolve();
        return;
      }
      window.setTimeout(tick, 120);
    };
    // 클릭 읽기는 같은 클릭의 캡처 단계에서 시작되므로, 한 박자 뒤부터 확인한다.
    window.setTimeout(tick, 150);
  });
}

function isMobileUserAgent(): boolean {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

// AI 추천 미리보기 초안은 sessionStorage 에 있다. 서버 렌더에는 없으므로 useSyncExternalStore 로
// 읽는다(서버/하이드레이션 중엔 undefined = 아직 모름, 클라이언트에선 문자열 또는 null = 없음).
const noopSubscribe = () => () => {};
function readAiCoursePreviewRaw(): string | null {
  try {
    return sessionStorage.getItem(AI_PREVIEW_STORAGE_KEY);
  } catch {
    return null;
  }
}

// 화면 읽기가 "1번째"를 숫자 그대로 읽으면 "한번째"처럼 어색하게 나온다(한국어 서수는
// "첫 번째"처럼 고유어를 써야 자연스럽다). 장소 목록은 보통 한 Day에 몇 곳 안 되므로 20번째까지만
// 고유어로 두고, 그 이상은 자연스러운 표현이 마땅치 않아 숫자로 대체한다.
const KOREAN_ORDINAL_PREFIXES = [
  "첫",
  "두",
  "세",
  "네",
  "다섯",
  "여섯",
  "일곱",
  "여덟",
  "아홉",
  "열",
  "열한",
  "열두",
  "열세",
  "열네",
  "열다섯",
  "열여섯",
  "열일곱",
  "열여덟",
  "열아홉",
  "스무"
];

function koreanOrdinal(n: number): string {
  const prefix = KOREAN_ORDINAL_PREFIXES[n - 1];
  return prefix ? `${prefix} 번째` : `${n}번째`;
}

// 코스 상세 → 뒤로가기 시 "어느 탭의, 어느 코스를 보다가 들어왔는지" 복원하기 위한 저장소.
// sessionStorage 사용 (탭 닫으면 사라져도 무방, 새로고침엔 살아있어야 하므로 localStorage 는 부적합).
const COURSE_LIST_RETURN_KEY = "dadaeyu:courseListReturn";
type CourseListReturn = {
  tab: "shared" | "recommend" | "my";
  courseId: number;
  scrollY: number;
  filters?: Filters; // 카드 클릭 당시의 필터 값 — 뒤로가기 시 그대로 복원
  showFilters?: boolean; // 필터 패널 펼침/접힘 상태
  sort?: CourseSort; // 카드 클릭 당시의 정렬 값 — 뒤로가기 시 그대로 복원
};

function saveCourseListReturn(
  tab: CourseListReturn["tab"],
  courseId: number,
  filters?: Filters,
  showFilters?: boolean,
  sort?: CourseSort
) {
  if (typeof window === "undefined") return;
  try {
    const payload: CourseListReturn = {
      tab,
      courseId,
      scrollY: window.scrollY,
      filters,
      showFilters,
      sort
    };
    sessionStorage.setItem(COURSE_LIST_RETURN_KEY, JSON.stringify(payload));
  } catch {
    // 저장 실패는 무시 — 스크롤/탭 복원이 안 될 뿐, 기능 자체엔 영향 없음.
  }
}

function readCourseListReturn(): CourseListReturn | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(COURSE_LIST_RETURN_KEY);
    return raw ? (JSON.parse(raw) as CourseListReturn) : null;
  } catch {
    return null;
  }
}

function clearCourseListReturn() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(COURSE_LIST_RETURN_KEY);
  } catch {
    // ignore
  }
}

// AI 추천 코스는 저장 전이라 실제 course_id가 없다 — 목록 카드를 누르면 그 초안을
// sessionStorage에 넣어두고 이 고정 id로 상세 화면(/course/[id])에 진입, 거기서 그대로 읽어와 보여준다.
const AI_PREVIEW_ROUTE_ID = "ai-preview";
const AI_PREVIEW_STORAGE_KEY = "dadaeyu:aiCoursePreview";

function saveAiCoursePreview(draft: RecommendedCourseDraft) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(AI_PREVIEW_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore
  }
}

// sessionStorage에 남아있던 draft는 필드가 추가되기 전 옛날 스키마일 수 있다(예: hashtags가
// 없던 시절 저장분) — 그대로 쓰면 course.hashtags.map() 같은 데서 런타임 에러가 난다. 읽을 때마다
// 최신 필드를 기본값으로 채워 넣어 방어한다.
function normalizeRecommendedCourseDraft(draft: RecommendedCourseDraft): RecommendedCourseDraft {
  return {
    ...draft,
    hashtags: Array.isArray(draft.hashtags) ? draft.hashtags : [],
    days: draft.days.map((day) => ({
      ...day,
      places: day.places.map((place) => ({
        ...place,
        categoryCode: place.categoryCode ?? null
      }))
    }))
  };
}

function parseAiCoursePreview(raw: string | null | undefined): RecommendedCourseDraft | null {
  if (!raw) return null;
  try {
    return normalizeRecommendedCourseDraft(JSON.parse(raw) as RecommendedCourseDraft);
  } catch {
    return null;
  }
}

// AI 추천 코스 탭의 필터+결과 세션. LLM 호출로 만든 결과라 비용/시간이 들어서, 뒤로가기는 물론
// 새로고침해도 그대로 남아있게 한다(탭을 닫기 전까지). 필터와 결과를 하나로 묶어서 저장해야
// "빈 필터인데 결과만 남아있는" 것 같은 화면 불일치가 안 생긴다 — 이 둘은 항상 같이 갱신된다.
const RECOMMEND_SESSION_KEY = "dadaeyu:recommendSession";
type RecommendSessionSnapshot = {
  filters: Filters;
  showFilters: boolean;
  showResults: boolean;
  courses: RecommendedCourseDraft[];
  notice: string;
};

function saveRecommendSession(snapshot: RecommendSessionSnapshot) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(RECOMMEND_SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore
  }
}

function readRecommendSession(): RecommendSessionSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(RECOMMEND_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RecommendSessionSnapshot;
    return {
      ...parsed,
      courses: (parsed.courses ?? []).map(normalizeRecommendedCourseDraft)
    };
  } catch {
    return null;
  }
}

type AuthorType = "admin" | "user";

// 등록자 표기 — 닉네임 + (관리자일 때만) 관리자 배지. 일반 유저 배지는 정보량이 없어 생략한다.
// 탈퇴 회원('deleted_…')은 '탈퇴한 사용자'로 바꿔 보여준다.
function CourseAuthorInline({ authorType, author }: { authorType: AuthorType; author: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <span className="truncate">{formatCourseAuthorName(author)}</span>
      {authorType === "admin" && (
        <span className="bg-navy-50 text-navy-700 text-caption inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-px font-semibold">
          <ShieldCheck className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
          관리자
        </span>
      )}
    </span>
  );
}

// 코스 카드 미리보기용 경유지(장소명·대표사진) — 목록 API엔 장소가 없어서 카드에 보이는 코스만
// tb_course_detail → tb_place 를 한 번에 묶어 조회한다. 같은 코스는 화면 이동 사이에도 재사용.
const coursePreviewCache = new Map<number, CoursePreviewStop[]>();
const placeThumbCache = new Map<number, CoursePreviewPlaceRow | null>();

async function loadPlaceRows(placeIds: number[]): Promise<void> {
  const missing = placeIds.filter((pid) => !placeThumbCache.has(pid));
  if (missing.length === 0) return;
  const { createClient } = await import("@/utils/supabase/client");
  const supabase = createClient();
  const { data, error } = await supabase
    .from("tb_place")
    .select("place_id, title, firstimage, lclssystm1, mapx, mapy, contentid")
    .in("place_id", missing);
  if (error) throw error;
  for (const pid of missing) placeThumbCache.set(pid, null);
  for (const row of (data ?? []) as CoursePreviewPlaceRow[]) placeThumbCache.set(row.place_id, row);
}

// 코스 요약용 무장애 원문(이동 경로·화장실) — contentid 별로 한 번만 조회해 목록·상세가 같이 쓴다.
// null = 무장애 정보 행 없음(미확인), 캐시에 없음 = 아직 불러오는 중.
const stopAccessCache = new Map<string, StopAccessibility | null>();
const COURSE_ACCESS_SELECT = COURSE_ACCESS_FIELDS.join(", ");

function primeStopAccessCache(
  contentIds: readonly string[],
  rows: readonly ({ contentid: string | number } & CourseAccessFields)[]
) {
  for (const cid of contentIds) stopAccessCache.set(cid, null);
  for (const row of rows)
    stopAccessCache.set(String(row.contentid), evaluateStopAccessibility(row));
}

async function loadStopAccess(contentIds: readonly string[]): Promise<void> {
  const missing = [...new Set(contentIds)].filter((cid) => cid && !stopAccessCache.has(cid));
  if (missing.length === 0) return;
  const { createClient } = await import("@/utils/supabase/client");
  const supabase = createClient();
  const { data, error } = await supabase
    .from("tb_place_barrierfree")
    .select(`contentid, ${COURSE_ACCESS_SELECT}`)
    .in("contentid", missing);
  if (error) throw error;
  primeStopAccessCache(
    missing,
    (data ?? []) as unknown as ({ contentid: string | number } & CourseAccessFields)[]
  );
}

/** contentId → 접근성 판정. undefined 는 아직 불러오는 중, null 은 정보 없음(미확인). */
function useStopAccess(contentIds: readonly (string | null | undefined)[]) {
  const key = [...new Set(contentIds.filter((c): c is string => !!c))].sort().join(",");
  const [, setVersion] = useState(0);
  useEffect(() => {
    const ids = key.split(",").filter(Boolean);
    if (ids.every((cid) => stopAccessCache.has(cid))) return;
    let active = true;
    loadStopAccess(ids)
      .catch(() => {
        // 요약은 부가 정보 — 실패하면 "미확인"으로 둔다(있는 것처럼 보이지 않게).
        for (const cid of ids) if (!stopAccessCache.has(cid)) stopAccessCache.set(cid, null);
      })
      .finally(() => {
        if (active) setVersion((v) => v + 1);
      });
    return () => {
      active = false;
    };
  }, [key]);
  return (contentId: string | null | undefined): StopAccessibility | null | undefined =>
    contentId ? stopAccessCache.get(contentId) : null;
}

function useCoursePreviewStops(courseIds: readonly number[]) {
  const key = courseIds.join(",");
  const [, setVersion] = useState(0);
  useEffect(() => {
    const missing = key
      .split(",")
      .filter(Boolean)
      .map(Number)
      .filter((cid) => !coursePreviewCache.has(cid));
    if (missing.length === 0) return;
    let active = true;
    void (async () => {
      try {
        const { createClient } = await import("@/utils/supabase/client");
        const supabase = createClient();
        const { data, error } = await supabase
          .from("tb_course_detail")
          .select("course_id, day, detail_id, place_id")
          .in("course_id", missing);
        if (error) throw error;
        const rows = (data ?? []) as CoursePreviewDetailRow[];
        await loadPlaceRows([...new Set(rows.map((r) => r.place_id))]);
        const places = new Map<number, CoursePreviewPlaceRow>();
        for (const r of rows) {
          const p = placeThumbCache.get(r.place_id);
          if (p) places.set(r.place_id, p);
        }
        const stops = buildCoursePreviewStops(rows, places);
        for (const cid of missing) coursePreviewCache.set(cid, stops.get(cid) ?? []);
      } catch {
        // 미리보기는 부가 정보 — 실패하면 경유지 없이 기본 경로 그림으로 둔다.
        for (const cid of missing) coursePreviewCache.set(cid, []);
      }
      if (active) setVersion((v) => v + 1);
    })();
    return () => {
      active = false;
    };
  }, [key]);
  return (courseId: number): CoursePreviewStop[] | null => coursePreviewCache.get(courseId) ?? null;
}

// AI 추천 초안은 장소 이름·분류를 이미 들고 있으므로 대표사진만 더 받아 붙인다.
function useRecommendedPreviewStops(courses: readonly RecommendedCourseDraft[]) {
  const placeIds = courses.flatMap((c) => c.days.flatMap((d) => d.places.map((p) => p.placeId)));
  const key = [...new Set(placeIds)].join(",");
  const [, setVersion] = useState(0);
  useEffect(() => {
    const ids = key.split(",").filter(Boolean).map(Number);
    if (ids.every((pid) => placeThumbCache.has(pid))) return;
    let active = true;
    loadPlaceRows(ids)
      .catch(() => {})
      .finally(() => {
        if (active) setVersion((v) => v + 1);
      });
    return () => {
      active = false;
    };
  }, [key]);
  return (course: RecommendedCourseDraft): CoursePreviewStop[] =>
    course.days.flatMap((d) =>
      d.places.map((p) => ({
        name: p.name,
        image: normalizeCourseImage(placeThumbCache.get(p.placeId)?.firstimage),
        categoryCode: p.categoryCode,
        day: d.day,
        lat: p.lat,
        lng: p.lng,
        contentId: p.contentId
      }))
    );
}

// 장소 사진 한 장 — 관광공사 이미지는 next/image 최적화, 그 외는 홈과 같은 프록시를 거친다.
function CoursePlaceImage({ src, sizes }: { src: string; sizes: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="bg-surface text-stone absolute inset-0 flex items-center justify-center">
        <MapPin className="h-5 w-5" aria-hidden="true" />
      </span>
    );
  }
  const delivery = resolveHomeImageDelivery(src);
  return (
    <Image
      src={delivery.src}
      alt=""
      fill
      sizes={sizes}
      quality={HOME_IMAGE_QUALITY}
      unoptimized={delivery.unoptimized}
      className="object-cover"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

// 사진이 없는 코스 — 경유지를 번호 점과 점선으로 이은 "노선도" 그림. 점 색은 지도 마커와 같은 테마 색.
function CourseRoutePreview({ stops }: { stops: CoursePreviewStop[] }) {
  const { shown, hiddenCount } = summarizeRouteStops(stops, 4);
  const columns = shown.length + (hiddenCount > 0 ? 1 : 0);
  if (columns === 0) {
    return (
      <div className="bg-surface text-stone flex h-full items-center justify-center gap-2 rounded-2xl">
        <Route className="h-5 w-5" aria-hidden="true" />
        <span className="text-label">아직 장소가 없어요</span>
      </div>
    );
  }
  const edge = `${50 / columns}%`;
  return (
    <div className="bg-surface relative flex h-full items-center overflow-hidden rounded-2xl px-2">
      {/* 지도 느낌의 옅은 등고선 */}
      <span
        aria-hidden="true"
        className="border-hairline-soft absolute -top-10 -right-8 h-36 w-36 rounded-full border-[10px]"
      />
      <span
        aria-hidden="true"
        className="border-hairline-soft absolute -bottom-16 -left-10 h-32 w-48 rounded-[50%] border-[8px]"
      />
      <ol
        className="relative grid w-full"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {columns > 1 && (
          <span
            aria-hidden="true"
            className="border-stone/60 absolute top-4 border-t-2 border-dashed"
            style={{ left: edge, right: edge }}
          />
        )}
        {shown.map((stop, i) => (
          <li
            key={`${stop.name}-${i}`}
            className="relative flex min-w-0 flex-col items-center px-1"
          >
            <span
              className="text-label tabular ring-surface text-fixed-white flex h-8 w-8 items-center justify-center rounded-full font-bold ring-4"
              style={{ background: getCategoryColor(stop.categoryCode) }}
            >
              {i + 1}
            </span>
            <span className="text-caption text-slate mt-1.5 line-clamp-2 w-full text-center break-keep">
              {stop.name}
            </span>
          </li>
        ))}
        {hiddenCount > 0 && (
          <li className="relative flex min-w-0 flex-col items-center px-1">
            <span className="bg-elevated text-ink text-label tabular ring-surface flex h-8 w-8 items-center justify-center rounded-full font-bold ring-4">
              +{hiddenCount}
            </span>
            <span className="text-caption text-steel mt-1.5">더보기</span>
          </li>
        )}
      </ol>
    </div>
  );
}

// 코스 카드 상단 그림 — 사진 2~3장이 있으면 콜라주, 없으면 경유지 노선도. 불러오는 중엔 같은 크기 skeleton.
function CourseCardVisual({
  stops,
  ai = false
}: {
  stops: CoursePreviewStop[] | null;
  ai?: boolean;
}) {
  if (stops == null) return <div className="skeleton h-32 rounded-2xl" aria-hidden="true" />;
  const images = pickCollageImages(stops, 3);
  return (
    <div className="relative h-32" aria-hidden="true">
      {images.length > 0 ? (
        <div
          className={`grid h-full gap-1 overflow-hidden rounded-2xl ${
            images.length === 3
              ? "grid-cols-3 grid-rows-2"
              : images.length === 2
                ? "grid-cols-2"
                : "grid-cols-1"
          }`}
        >
          {images.map((src, i) => (
            <span
              key={src}
              className={`bg-surface relative block overflow-hidden ${
                images.length === 3 && i === 0 ? "col-span-2 row-span-2" : ""
              }`}
            >
              <CoursePlaceImage
                src={src}
                sizes={
                  i === 0 ? "(max-width: 639px) 66vw, 20rem" : "(max-width: 639px) 33vw, 10rem"
                }
              />
            </span>
          ))}
        </div>
      ) : (
        <CourseRoutePreview stops={stops} />
      )}
      {images.length > 0 && stops.length > 0 && (
        <span className="text-caption absolute inset-x-0 bottom-0 flex items-end rounded-b-2xl bg-gradient-to-t from-black/65 to-transparent px-3 pt-8 pb-2.5 font-semibold text-white">
          <span className="truncate">
            {stops[0].name}
            {stops.length > 1 && ` → ${stops[stops.length - 1].name}`}
          </span>
        </span>
      )}
      {ai && (
        <span className="bg-elevated text-accent text-caption absolute top-2 left-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold shadow-sm">
          <Sparkles className="h-3 w-3" strokeWidth={2.25} />
          AI 추천
        </span>
      )}
    </div>
  );
}

// 카드 미리보기 경유지(Day·좌표·contentId 포함)를 코스 요약으로 — 접근성은 이미 받은 것만 쓴다.
function summarizePreviewStops(
  stops: CoursePreviewStop[] | null,
  accessFor: (contentId: string | null | undefined) => StopAccessibility | null | undefined
): CourseSummary | null {
  if (!stops) return null;
  const byDay = new Map<number, SummaryStop[]>();
  for (const stop of stops) {
    const day = stop.day ?? 1;
    const list = byDay.get(day) ?? [];
    list.push({ name: stop.name, lat: stop.lat, lng: stop.lng, access: accessFor(stop.contentId) });
    byDay.set(day, list);
  }
  return summarizeCourse(
    [...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([day, places]) => ({ day, places }))
  );
}

// 카드 한 줄 요약 — "N곳 · 직선 x km · 확인 n/N". 접근성을 아직 못 받았으면 그 자리만 skeleton.
function CourseCardSummaryLine({
  placeCount,
  summary
}: {
  placeCount: number;
  summary: CourseSummary | null;
}) {
  const allConfirmed = summary?.verdict === "all-confirmed";
  return (
    <span className="text-slate text-label tabular flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 font-semibold">
      <MapPin className="text-steel h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
      <span className="shrink-0">{placeCount}곳</span>
      {summary?.totalStraightM != null && (
        <>
          <span aria-hidden="true" className="text-stone">
            ·
          </span>
          <span className="shrink-0 whitespace-nowrap">
            직선 {formatStraightDistance(summary.totalStraightM)}
          </span>
        </>
      )}
      {summary && summary.stopCount > 0 && (
        <>
          <span aria-hidden="true" className="text-stone">
            ·
          </span>
          {summary.accessLoaded ? (
            <span
              className={`text-caption inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 font-bold whitespace-nowrap ${
                allConfirmed
                  ? "bg-accent-soft text-accent-soft-foreground"
                  : "bg-surface text-slate"
              }`}
            >
              {allConfirmed ? (
                <CircleCheck className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
              ) : null}
              확인 {summary.stepFreeConfirmed}/{summary.stopCount}
            </span>
          ) : (
            <span className="skeleton h-5 w-14 rounded-md" aria-hidden="true" />
          )}
        </>
      )}
    </span>
  );
}

// 공유·추천·내 코스 카드 공통 본문. 카드 링크(aria-label 완결 문구)는 각 목록에서 감싼다.
function CourseCardBody({
  title,
  authorType,
  author,
  placeCount,
  startDate,
  endDate,
  dayCount,
  rating,
  likeCount,
  summary,
  isPrivate,
  ai = false,
  stops,
  routeSummary,
  trailing
}: {
  title: string;
  authorType: AuthorType;
  author: string;
  placeCount: number;
  startDate?: string | null;
  endDate?: string | null;
  dayCount?: number;
  rating?: number;
  likeCount?: number;
  hashtags: string[];
  summary?: string;
  isPrivate?: boolean;
  ai?: boolean;
  stops: CoursePreviewStop[] | null;
  routeSummary: CourseSummary | null;
  trailing?: ReactNode;
}) {
  const period = formatCourseDateRange(startDate, endDate);
  const meta: string[] = [];
  if (period) meta.push(period);
  if (dayCount && dayCount > 0) meta.push(`${dayCount}일`);
  return (
    <div>
      <CourseCardVisual stops={stops} ai={ai} />
      <div className="px-1 pt-3">
        <div className="flex items-start gap-2">
          <h3 className="text-ink text-subheading line-clamp-2 flex-1 break-keep">
            {isPrivate && (
              <span className="bg-surface text-slate text-caption mr-1.5 inline-flex -translate-y-px items-center rounded-md px-1.5 py-0.5 align-middle font-semibold">
                비공개
              </span>
            )}
            {title}
          </h3>
          {trailing}
        </div>
        <div className="text-steel text-label mt-1 flex min-w-0 items-center gap-1.5">
          <CourseAuthorInline authorType={authorType} author={author} />
          {meta.map((m) => (
            <span key={m} className="tabular flex shrink-0 items-center gap-1.5 whitespace-nowrap">
              <span aria-hidden="true">·</span>
              {m}
            </span>
          ))}
        </div>
        {summary && (
          <p className="text-slate text-label mt-1.5 line-clamp-2 break-keep">{summary}</p>
        )}
        <div className="border-hairline-soft text-label tabular mt-3 flex min-w-0 items-center gap-3 border-t pt-3">
          <CourseCardSummaryLine placeCount={placeCount} summary={routeSummary} />
          {(likeCount != null || (rating != null && rating > 0)) && (
            <span className="ml-auto flex shrink-0 items-center gap-2.5">
              {rating != null && rating > 0 && (
                <span className="text-ink inline-flex items-center gap-1 font-semibold">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {rating.toFixed(1)}
                </span>
              )}
              {likeCount != null && (
                <span className="text-steel inline-flex items-center gap-1 font-semibold">
                  <Heart className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  {likeCount}
                </span>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// 채운 칩 — 기본 bg-surface, 선택/적용 상태는 accent-soft.
const courseChipClass = (active: boolean) =>
  `pressable focus-visible:ring-ring text-label inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
    active
      ? "bg-accent-soft text-accent-soft-foreground [.high-contrast_&]:border-2 [.high-contrast_&]:border-ink"
      : "bg-elevated text-slate hover:bg-elevated-pressed [.high-contrast_&]:border [.high-contrast_&]:border-hairline"
  }`;

// 목록 상단 칩 줄 — [필터 (n)] [정렬 ▾] [초기화]. 캔버스 위라 칩은 흰 채움.
function CourseListToolbar({
  filterOpen,
  filterCount,
  onToggleFilter,
  onReset,
  showReset,
  sort,
  filterLabel = "필터"
}: {
  filterOpen: boolean;
  filterCount: number;
  onToggleFilter: () => void;
  onReset: () => void;
  showReset: boolean;
  sort?: { value: CourseSort; onChange: (v: CourseSort) => void };
  filterLabel?: string;
}) {
  return (
    <div className="scroll-row -mx-4 gap-2 px-4 md:mx-0 md:px-0">
      <button
        type="button"
        onClick={onToggleFilter}
        aria-expanded={filterOpen}
        className={courseChipClass(filterCount > 0 || filterOpen)}
      >
        <SlidersHorizontal className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
        {filterLabel}
        {filterCount > 0 && (
          <span className="bg-accent text-accent-foreground text-caption tabular flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-bold">
            {filterCount}
          </span>
        )}
        <ChevronDown
          className={`h-4 w-4 transition-transform ${filterOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {sort && (
        <Select
          value={sort.value}
          onChange={(v) => sort.onChange(v as CourseSort)}
          ariaLabel="정렬 기준"
          className="bg-elevated text-slate hover:bg-elevated-pressed text-label h-11 rounded-full border-transparent pr-3 pl-4 font-semibold"
          options={COURSE_SORT_OPTIONS}
        />
      )}
      {showReset && (
        <button type="button" onClick={onReset} className={courseChipClass(false)}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          초기화
        </button>
      )}
    </div>
  );
}

// 목록 로딩 — 카드와 같은 모양의 skeleton.
function CourseListSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="코스 목록 불러오는 중"
    >
      {[0, 1, 2].map((i) => (
        <div key={i} className="surface-group p-4">
          <div className="skeleton h-32 rounded-2xl" />
          <div className="space-y-2 px-1 pt-3">
            <div className="skeleton h-5 w-3/4" />
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton h-4 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

// 빈 상태 — 공용 EmptyState(다유 캐릭터 / 의미 아이콘) + 채운 버튼 하나. bare 면 그룹 카드 없이.
function CourseEmptyState({
  visual,
  message,
  detail,
  actionLabel,
  onAction,
  primary = false,
  tone,
  bare = false
}: {
  visual: "mascot" | SymbolIconName;
  message: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
  primary?: boolean;
  tone?: "error";
  bare?: boolean;
}) {
  return (
    <div className={bare ? "" : "surface-group animate-rise"}>
      <EmptyState
        visual={visual}
        title={message}
        description={detail}
        tone={tone}
        action={
          actionLabel && onAction ? (
            <button
              type="button"
              onClick={onAction}
              className={`pressable focus-visible:ring-ring text-body h-12 rounded-2xl px-5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
                primary
                  ? "bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed"
                  : "bg-surface text-ink hover:bg-elevated-pressed"
              }`}
            >
              {actionLabel}
            </button>
          ) : undefined
        }
      />
    </div>
  );
}

// /api/courses/recommend 응답 — AI가 필터 조건에 맞춰 즉석에서 설계한 코스 초안.
// 아직 tb_course 에 저장되지 않은 상태라 course_id 가 없다 — "저장" 시에만 실제 코스가 된다.
interface RecommendedCoursePlace {
  placeId: number;
  contentId: string;
  name: string;
  lat: number;
  lng: number;
  startHour: number;
  endHour: number;
  categoryCode: string | null;
}
interface RecommendedCourseDay {
  day: number;
  places: RecommendedCoursePlace[];
}
interface RecommendedCourseDraft {
  title: string;
  summary: string;
  placeCount: number;
  hashtags: string[];
  // 추천 요청 시 선택한 여행 기간 — API 응답 자체엔 없어서, 요청에 쓴 filters.dateFrom/dateTo를
  // 그대로 붙여 미리보기/저장에 쓴다(실제 코스 저장이 없는 미리보기 단계라 서버가 몰라도 된다).
  startDate?: string;
  endDate?: string;
  days: RecommendedCourseDay[];
}

// "YYYY-MM-DD..." / "YYYY-MM-DD" 형태의 날짜값을 "YYYY.MM.DD" 로 통일해 보여준다.
function formatDotDate(value?: string | null): string {
  if (!value) return "-";
  return value.slice(0, 10).replaceAll("-", ".");
}

export default function Course() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : undefined;
  // 코스 상세(지도 포함, calc(100dvh-64px) 고정 레이아웃)일 때만 body 스크롤을 잠근다 —
  // 목록 화면은 일반 페이지 스크롤이 그대로 필요하다.
  useLockBodyScroll(Boolean(id));
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, member, loading: authLoading } = useAuth();
  // 코스 추가/취소 후, 혹은 코스 상세에서 뒤로가기 시 원래 보던 탭이 유지되도록 쿼리로 초기 탭을 정한다.
  const tabParam = searchParams.get("tab");
  const initialTab = tabParam === "my" || tabParam === "recommend" ? tabParam : "shared";
  const [activeTab, setActiveTab] = useState<"shared" | "recommend" | "my">(initialTab);
  const [loginNotice, setLoginNotice] = useState(false);
  const showLoginNotice = () => {
    setLoginNotice(true);
    setTimeout(() => setLoginNotice(false), 2000);
  };
  const goCreateCourse = () => {
    if (!user) {
      showLoginNotice();
      return;
    }
    router.push("/course/new");
  };

  // 공유/추천/내 코스 필터 공통 — 위치(구/동) 선택지. tb_place.ldongsigngucd 는 이름이 아니라
  // 코드로 저장돼 있어서, 필터 UI(이름 기준)와 서버 조회(코드 기준) 사이를 변환해줘야 한다.
  const [sharedAreaCodes, setSharedAreaCodes] = useState<{ code: string; name: string }[]>([]);
  useEffect(() => {
    let active = true;
    fetch("/api/area-code")
      .then((r) => r.json())
      .then((data) => {
        if (active) setSharedAreaCodes(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // 내 코스 — tb_course 중 register=로그인 사용자 id 인 행만, 공유 코스와 동일한 필터를
  // 서버(/api/courses/shared?mine=1)에 적용해 페이지 단위로 로드한다.
  const MY_COURSES_PAGE_SIZE = 20;
  const [myDbCourses, setMyDbCourses] = useState<TourismSharedCourse[]>([]);
  const [myCoursesError, setMyCoursesError] = useState("");
  const [myHasMore, setMyHasMore] = useState(false);
  // course_id -> tb_course_like 행 개수 (즐겨찾기 수)
  const [courseLikeCounts, setCourseLikeCounts] = useState<Record<number, number>>({});
  // course_id -> 일정 요약(며칠 일정인지, 장소 몇 곳인지)
  const [courseMeta, setCourseMeta] = useState<
    Record<number, { duration: string; places: number }>
  >({});
  // course_id -> 해시태그(포함된 장소들의 대분류+접근성 종합 상위 3개)
  const [courseHashtags, setCourseHashtags] = useState<Record<number, string[]>>({});
  // course_id -> 별점 평균(tb_post.course_rating, 소수 1자리). 후기 없으면 0.
  const [courseRatings, setCourseRatings] = useState<Record<number, number>>({});

  // 내 코스 필터 — 공유 코스와 동일한 필터 UI/서버 로직(mine=1)을 그대로 재사용한다.
  // 코스 상세 → 뒤로가기로 돌아왔을 때 카드 클릭 당시의 필터를 그대로 복원한다.
  const [showMyFilters, setShowMyFilters] = useState(() => {
    const saved = !id ? readCourseListReturn() : null;
    return saved?.tab === "my" ? !!saved.showFilters : false;
  });
  const [myFilters, setMyFilters] = useState<Filters>(() => {
    const saved = !id ? readCourseListReturn() : null;
    return saved?.tab === "my" && saved.filters ? saved.filters : DEFAULT_FILTERS;
  });
  // "검색" 버튼을 눌러야 draft 가 실제 조회에 쓰이는 myFilters 로 반영된다.
  const [myFilterDraft, setMyFilterDraft] = useState<Filters>(myFilters);
  // 정렬은 필터와 달리 고르는 즉시 바로 반영된다(검색 버튼 없이).
  const [mySort, setMySort] = useState<CourseSort>(() => {
    const saved = !id ? readCourseListReturn() : null;
    return saved?.tab === "my" && saved.sort ? saved.sort : DEFAULT_COURSE_SORT;
  });
  const myGuCode = sharedAreaCodes.find((a) => a.name === myFilters.gu)?.code ?? "";
  const myDraftGuCode = sharedAreaCodes.find((a) => a.name === myFilterDraft.gu)?.code ?? "";
  const myDongOptions = useDongOptions(myDraftGuCode);

  // 필터가 바뀔 때만 재조회하도록, 배열은 정렬 후 문자열 키로 비교한다 (공유 코스와 동일 패턴).
  const myFilterKey = JSON.stringify({
    accessibility: [...myFilters.accessibility].sort(),
    themes: [...myFilters.themes].sort(),
    favoritesOnly: myFilters.favoritesOnly,
    gu: myGuCode,
    dong: myFilters.dong,
    headcount: myFilters.headcount,
    dateFrom: myFilters.dateFrom,
    dateTo: myFilters.dateTo,
    minRating: myFilters.minRating,
    sort: mySort
  });

  // (offset, limit) 구간의 내 코스를 공유 코스와 동일한 필터로 조회한다. 초기 로드/더보기 양쪽에서 재사용.
  const loadMyCoursesPage = useCallback(
    async (offset: number, limit: number) => {
      const { items, hasMore } = await fetchSharedCourses(offset, limit, {
        accessibility: myFilters.accessibility,
        themes: myFilters.themes,
        favoritesOnly: myFilters.favoritesOnly,
        gu: myGuCode,
        dong: myFilters.dong,
        headcount: myFilters.headcount,
        dateFrom: myFilters.dateFrom,
        dateTo: myFilters.dateTo,
        minRating: myFilters.minRating,
        mine: true,
        sort: mySort
      });
      const likeCounts: Record<number, number> = {};
      const meta: Record<number, { duration: string; places: number }> = {};
      const hashtags: Record<number, string[]> = {};
      const ratings: Record<number, number> = {};
      for (const c of items) {
        likeCounts[c.course_id] = c.like_count;
        hashtags[c.course_id] = c.hashtags;
        ratings[c.course_id] = c.average_rating;
        meta[c.course_id] = {
          duration: c.day_count > 1 ? `${c.day_count}일` : "반일",
          places: c.place_count
        };
      }
      return { courses: items, hasMore, likeCounts, meta, hashtags, ratings } as const;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [myFilterKey]
  );

  // user 는 Supabase 의 onAuthStateChange(토큰 자동 리프레시, 탭 포커스 복귀 시 세션 재검증 등)가
  // 일어날 때마다 "내용은 같아도 매번 새 객체 참조"로 갱신된다. 이 effect의 deps 에 user 객체
  // 자체를 넣으면 그 재발급마다 재실행되어 무한 스크롤로 불러온 목록을 처음 20개로 계속 덮어써버린다
  // (그래서 "스크롤해도 안 늘어나는 것처럼" 보임) — 실제로 로그인 사용자가 바뀔 때만 반응하도록
  // user?.id (문자열 값)만 deps 로 쓴다.
  const userId = user?.id;
  // 로딩 상태는 "지금 요청해야 할 키(사용자+필터)"와 "마지막으로 응답을 반영한 키"를 비교해 계산한다.
  // effect 안에서 setLoading(true)를 바로 부르지 않아도(=연쇄 렌더 없이) 필터가 바뀌는 즉시 로딩으로 보인다.
  const myRequestKey = userId ? `${userId}|${myFilterKey}` : null;
  const [myLoadedKey, setMyLoadedKey] = useState<string | null>(null);
  const myCoursesLoading = myRequestKey != null && myLoadedKey !== myRequestKey;
  const [myLoadingMoreKey, setMyLoadingMoreKey] = useState<string | null>(null);
  const myCoursesLoadingMore = myRequestKey != null && myLoadingMoreKey === myRequestKey;
  // 로그아웃하면 "내 코스" 목록을 비운다 — effect 대신 렌더 중 이전 값과 비교해 한 번만 조정한다.
  const [myListUserId, setMyListUserId] = useState(userId);
  if (myListUserId !== userId) {
    setMyListUserId(userId);
    if (!userId) {
      setMyDbCourses([]);
      setMyCoursesError("");
      setCourseLikeCounts({});
      setCourseMeta({});
      setCourseHashtags({});
      setCourseRatings({});
      setMyHasMore(false);
      setMyLoadedKey(null);
    }
  }
  // 필터 "세대" — 공유 코스와 동일하게, 필터가 바뀔 때(=처음부터 다시 조회할 때)만 증가한다.
  const myGenerationRef = useRef(0);
  // sentinel 의 IntersectionObserver 콜백과 "뒤로가기 복원" 효과가 거의 동시에 loadMore 를
  // 부를 수 있는데, 그 둘 사이 간격이 setState 커밋보다 짧으면 myCoursesLoadingMore 상태값이
  // 아직 갱신 전이라 가드를 통과해 같은 offset 으로 중복 요청 → 같은 코스가 두 번 붙어 React key
  // 중복 경고가 난다. ref 는 동기적으로 즉시 반영되므로 이 레이스를 막는다.
  const myLoadingMoreInFlightRef = useRef(false);
  useEffect(() => {
    if (!userId) return;
    const generation = ++myGenerationRef.current;
    const requestKey = `${userId}|${myFilterKey}`;
    myLoadingMoreInFlightRef.current = false;
    (async () => {
      try {
        const page = await loadMyCoursesPage(0, MY_COURSES_PAGE_SIZE);
        if (myGenerationRef.current !== generation) return;
        setMyCoursesError("");
        setMyDbCourses(page.courses);
        setCourseLikeCounts(page.likeCounts);
        setCourseMeta(page.meta);
        setCourseHashtags(page.hashtags);
        setCourseRatings(page.ratings);
        setMyHasMore(page.hasMore);
      } catch (e) {
        if (myGenerationRef.current !== generation) return;
        setMyCoursesError(e instanceof Error ? e.message : String(e));
      } finally {
        if (myGenerationRef.current === generation) setMyLoadedKey(requestKey);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, myFilterKey]);

  const loadMoreMyCourses = useCallback(async () => {
    if (!userId || !myRequestKey || myCoursesLoading || myCoursesLoadingMore || !myHasMore) return;
    if (myLoadingMoreInFlightRef.current) return;
    myLoadingMoreInFlightRef.current = true;
    const generation = myGenerationRef.current;
    const offset = myDbCourses.length;
    setMyLoadingMoreKey(myRequestKey);
    try {
      const page = await loadMyCoursesPage(offset, MY_COURSES_PAGE_SIZE);
      if (myGenerationRef.current !== generation) return;
      // 방어적 중복 제거 — 레이스로 같은 페이지가 두 번 붙는 경우에도 React key 중복이 나지 않게.
      setMyDbCourses((prev) => {
        const existingIds = new Set(prev.map((c) => c.course_id));
        return [...prev, ...page.courses.filter((c) => !existingIds.has(c.course_id))];
      });
      setCourseLikeCounts((prev) => ({ ...prev, ...page.likeCounts }));
      setCourseMeta((prev) => ({ ...prev, ...page.meta }));
      setCourseHashtags((prev) => ({ ...prev, ...page.hashtags }));
      setCourseRatings((prev) => ({ ...prev, ...page.ratings }));
      setMyHasMore(page.hasMore);
    } catch (e) {
      if (myGenerationRef.current !== generation) return;
      setMyCoursesError(e instanceof Error ? e.message : String(e));
    } finally {
      myLoadingMoreInFlightRef.current = false;
      if (myGenerationRef.current === generation) setMyLoadingMoreKey(null);
    }
  }, [
    userId,
    myRequestKey,
    myCoursesLoading,
    myCoursesLoadingMore,
    myHasMore,
    myDbCourses.length,
    loadMyCoursesPage
  ]);

  // 무한 스크롤 — 목록 하단 sentinel 이 보이면 자동으로 다음 페이지 로드.
  // sentinel 은 탭 전환(activeTab)·hasMore 변화에 따라 DOM 에 붙었다 떨어졌다 하므로,
  // useEffect + deps 로 옵저버를 붙이면 "노드는 새로 생겼는데 deps 는 그대로"인 순간
  // (예: 다른 탭에 있는 동안 hasMore 가 true 로 바뀜 → 나중에 탭을 열어도 재실행 안 됨)
  // 옵저버가 영영 안 붙거나, 이미 제거된 옛 노드를 계속 관찰하게 된다.
  // callback ref 는 노드가 붙고 떨어질 때마다 정확히 호출되므로 그 문제가 원천 차단된다.
  // loadMore 는 페이지를 불러올 때마다 정체성이 바뀌니 ref 로 최신 것만 참조한다
  // (옵저버를 매번 재생성하면 이미 보이는 sentinel 재관찰 → 즉시 재발화로 전부 로드돼버림).
  const loadMoreMyCoursesRef = useRef(loadMoreMyCourses);
  useEffect(() => {
    loadMoreMyCoursesRef.current = loadMoreMyCourses;
  }, [loadMoreMyCourses]);
  const myObserverRef = useRef<IntersectionObserver | null>(null);
  const setMySentinel = useCallback((el: HTMLDivElement | null) => {
    myObserverRef.current?.disconnect();
    myObserverRef.current = null;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMoreMyCoursesRef.current();
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    myObserverRef.current = observer;
  }, []);

  // 코스 삭제(소프트 삭제) — 목록에서 바로 삭제, 성공하면 목록에서도 즉시 제거.
  const [deletingCourseId, setDeletingCourseId] = useState<number | null>(null);
  const handleDeleteCourse = async (e: MouseEvent, courseId: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm("이 코스를 삭제할까요? 되돌릴 수 없습니다.")) return;
    if (!user) return;
    setDeletingCourseId(courseId);
    try {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();
      const { error } = await supabase
        .from("tb_course")
        .update({ delete_yn: "Y", deletetime: new Date().toISOString(), deleter: user.id })
        .eq("course_id", courseId);
      if (error) throw error;
      setMyDbCourses((prev) => prev.filter((c) => c.course_id !== courseId));
    } catch (e2) {
      const message =
        e2 instanceof Error
          ? e2.message
          : typeof e2 === "object" && e2 !== null && "message" in e2
            ? String((e2 as { message: unknown }).message)
            : String(e2);
      setMyCoursesError(message);
    } finally {
      setDeletingCourseId(null);
    }
  };

  // 공유 코스 필터 (먼저 선언 — 아래 조회 로직에서 이 값을 참조한다)
  // 코스 상세 → 뒤로가기로 돌아왔을 때 카드 클릭 당시의 필터를 그대로 복원한다.
  const [showSharedFilters, setShowSharedFilters] = useState(() => {
    const saved = !id ? readCourseListReturn() : null;
    return saved?.tab === "shared" ? !!saved.showFilters : false;
  });
  const [sharedFilters, setSharedFilters] = useState<Filters>(() => {
    const saved = !id ? readCourseListReturn() : null;
    return saved?.tab === "shared" && saved.filters ? saved.filters : DEFAULT_FILTERS;
  });
  // 필터 패널에서 만지는 건 "초안(draft)" — 검색 버튼을 눌러야 실제 조회에 쓰이는 sharedFilters
  // 로 반영된다(선택할 때마다 바로 검색되지 않도록).
  const [sharedFilterDraft, setSharedFilterDraft] = useState<Filters>(sharedFilters);
  // 정렬은 필터와 달리 고르는 즉시 바로 반영된다(검색 버튼 없이).
  const [sharedSort, setSharedSort] = useState<CourseSort>(() => {
    const saved = !id ? readCourseListReturn() : null;
    return saved?.tab === "shared" && saved.sort ? saved.sort : DEFAULT_COURSE_SORT;
  });
  // 조회에 실제로 쓰이는 건 "적용된" 필터(sharedFilters) 기준 코드.
  const sharedGuCode = sharedAreaCodes.find((a) => a.name === sharedFilters.gu)?.code ?? "";
  // 반면 동 선택지는 필터 패널에서 "구"를 고르는 즉시(검색 누르기 전이라도) 바뀌어야 하므로
  // draft 기준으로 따로 계산한다.
  const sharedDraftGuCode =
    sharedAreaCodes.find((a) => a.name === sharedFilterDraft.gu)?.code ?? "";
  const sharedDongOptions = useDongOptions(sharedDraftGuCode);

  // 접근성/테마/위치/즐겨찾기는 서버(쿼리 파라미터)에서 필터링한다 — 무한스크롤 페이지네이션과
  // 맞물려야 해서 클라이언트에서 로드된 페이지만 걸러내면 hasMore 판정이 어긋난다.
  // 배열은 순서와 무관하게 같은 조합이면 같은 요청으로 취급하려고 정렬 후 문자열 키로 비교한다.
  // gu 는 이름이 아니라 변환된 코드(sharedGuCode)를 키에 넣어야, area-code 로딩이 늦게 끝나
  // sharedGuCode 가 나중에 채워지는 경우에도 재조회가 정확히 트리거된다.
  const sharedFilterKey = JSON.stringify({
    accessibility: [...sharedFilters.accessibility].sort(),
    themes: [...sharedFilters.themes].sort(),
    favoritesOnly: sharedFilters.favoritesOnly,
    gu: sharedGuCode,
    dong: sharedFilters.dong,
    headcount: sharedFilters.headcount,
    dateFrom: sharedFilters.dateFrom,
    dateTo: sharedFilters.dateTo,
    minRating: sharedFilters.minRating,
    sort: sharedSort
  });

  // 공유 코스 — tb_course.open_yn='Y' 를 필터 조건에 맞춰 DB에서 페이지 단위로 조회
  const SHARED_PAGE_SIZE = 20;
  const [sharedDbCourses, setSharedDbCourses] = useState<TourismSharedCourse[]>([]);
  // 로딩 여부는 "마지막으로 응답을 반영한 필터 키"와 지금 키를 비교해 계산한다(내 코스와 같은 방식).
  const [sharedLoadedKey, setSharedLoadedKey] = useState<string | null>(null);
  const sharedCoursesLoading = sharedLoadedKey !== sharedFilterKey;
  const [sharedLoadingMoreKey, setSharedLoadingMoreKey] = useState<string | null>(null);
  const sharedCoursesLoadingMore = sharedLoadingMoreKey === sharedFilterKey;
  const [sharedCoursesError, setSharedCoursesError] = useState("");
  const [sharedHasMore, setSharedHasMore] = useState(false);

  // 필터 "세대" — 필터가 바뀔 때(=처음부터 다시 조회할 때)만 증가한다.
  // "더보기"는 새 세대를 만들지 않고 현재 세대에 속한다: 더보기가 세대를 올려버리면 진행 중이던
  // 초기 조회가 stale 로 판정돼 응답이 통째로 버려지고 로딩 플래그도 못 내려 스피너가 고착된다.
  // 응답 도착 시 자기 세대가 아직 유효한지 확인한 뒤에만 상태를 반영한다.
  const sharedGenerationRef = useRef(0);
  // sentinel 의 IntersectionObserver 콜백과 "뒤로가기 복원" 효과가 거의 동시에 loadMore 를
  // 부를 수 있는데, 그 간격이 setState 커밋보다 짧으면 sharedCoursesLoadingMore 상태값이 아직
  // 갱신 전이라 가드를 통과해 같은 offset 으로 중복 요청 → 같은 코스가 두 번 붙어 React key 중복
  // 경고가 난다. ref 는 동기적으로 즉시 반영되므로 이 레이스를 막는다.
  const sharedLoadingMoreInFlightRef = useRef(false);

  useEffect(() => {
    const generation = ++sharedGenerationRef.current;
    const requestKey = sharedFilterKey;
    sharedLoadingMoreInFlightRef.current = false;
    // 진행 중이던 "더보기"는 이 세대에서 무효 — 더보기 스피너는 키 비교로 계산되므로 필터 키가
    // 바뀌는 순간 자동으로 꺼진다.
    (async () => {
      try {
        const { items, hasMore } = await fetchSharedCourses(0, SHARED_PAGE_SIZE, {
          accessibility: sharedFilters.accessibility,
          themes: sharedFilters.themes,
          favoritesOnly: sharedFilters.favoritesOnly,
          gu: sharedGuCode,
          dong: sharedFilters.dong,
          headcount: sharedFilters.headcount,
          dateFrom: sharedFilters.dateFrom,
          dateTo: sharedFilters.dateTo,
          minRating: sharedFilters.minRating,
          sort: sharedSort
        });
        if (sharedGenerationRef.current !== generation) return;
        setSharedCoursesError("");
        setSharedDbCourses(items);
        setSharedHasMore(hasMore);
      } catch (e) {
        if (sharedGenerationRef.current !== generation) return;
        console.error("[course] 공유 코스 조회 실패", e);
        setSharedCoursesError("공유 코스를 불러오지 못했어요.");
      } finally {
        if (sharedGenerationRef.current === generation) setSharedLoadedKey(requestKey);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedFilterKey]);

  const loadMoreSharedCourses = useCallback(async () => {
    // 초기 조회(필터 변경 등)가 진행 중이면 더보기는 건너뛴다 — 목록이 스피너로 바뀌며 페이지가
    // 짧아진 순간 sentinel 이 뷰포트에 들어와 발화하는 것을 막는다.
    if (sharedCoursesLoading || sharedCoursesLoadingMore || !sharedHasMore) return;
    if (sharedLoadingMoreInFlightRef.current) return;
    sharedLoadingMoreInFlightRef.current = true;
    const generation = sharedGenerationRef.current; // 세대를 올리지 않고 현재 세대에 속한다
    const offset = sharedDbCourses.length;
    setSharedLoadingMoreKey(sharedFilterKey);
    try {
      const { items, hasMore } = await fetchSharedCourses(offset, SHARED_PAGE_SIZE, {
        accessibility: sharedFilters.accessibility,
        themes: sharedFilters.themes,
        favoritesOnly: sharedFilters.favoritesOnly,
        gu: sharedGuCode,
        dong: sharedFilters.dong,
        headcount: sharedFilters.headcount,
        dateFrom: sharedFilters.dateFrom,
        dateTo: sharedFilters.dateTo,
        minRating: sharedFilters.minRating,
        sort: sharedSort
      });
      if (sharedGenerationRef.current !== generation) return;
      // 방어적 중복 제거 — 레이스로 같은 페이지가 두 번 붙는 경우에도 React key 중복이 나지 않게.
      setSharedDbCourses((prev) => {
        const existingIds = new Set(prev.map((c) => c.course_id));
        return [...prev, ...items.filter((c) => !existingIds.has(c.course_id))];
      });
      setSharedHasMore(hasMore);
    } catch (e) {
      if (sharedGenerationRef.current !== generation) return;
      // 더보기 실패는 이미 불러온 목록을 지우지 않는다. 다음에 끝까지 내리면 다시 시도한다.
      console.error("[course] 공유 코스 더보기 실패", e);
    } finally {
      sharedLoadingMoreInFlightRef.current = false;
      if (sharedGenerationRef.current === generation) setSharedLoadingMoreKey(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sharedCoursesLoading,
    sharedCoursesLoadingMore,
    sharedHasMore,
    sharedDbCourses.length,
    sharedFilterKey,
    sharedGuCode
  ]);

  // 무한 스크롤 — 내 코스 쪽과 동일하게 callback ref 로 sentinel 노드에 옵저버를 붙인다.
  const loadMoreSharedCoursesRef = useRef(loadMoreSharedCourses);
  useEffect(() => {
    loadMoreSharedCoursesRef.current = loadMoreSharedCourses;
  }, [loadMoreSharedCourses]);
  const sharedObserverRef = useRef<IntersectionObserver | null>(null);
  const setSharedSentinel = useCallback((el: HTMLDivElement | null) => {
    sharedObserverRef.current?.disconnect();
    sharedObserverRef.current = null;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMoreSharedCoursesRef.current();
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    sharedObserverRef.current = observer;
  }, []);

  // 추천 코스 필터 — 공유 코스와 동일하게 뒤로가기 시 필터 복원.
  // 추천 코스 탭의 필터/결과는 뒤로가기는 물론 새로고침해도 그대로 남아있어야 해서(LLM 호출 결과라
  // 비용·시간이 듦), "카드를 눌러 상세로 들어갔다 왔는지"와 무관하게 sessionStorage에서 무조건
  // 복원한다(readRecommendSession). 공유 코스 탭의 필터가 카드 클릭 시점의 courseListReturn에만
  // 의존하는 것과는 다른 범위 — 필터와 결과를 항상 같이 저장/복원해서 화면이 어긋나지 않게 한다.
  const restoredRecommendSession = !id ? readRecommendSession() : null;
  const [showFilters, setShowFilters] = useState(
    () => restoredRecommendSession?.showFilters ?? false
  );
  const [filters, setFilters] = useState<Filters>(
    () => restoredRecommendSession?.filters ?? DEFAULT_FILTERS
  );
  const [showResults, setShowResults] = useState(
    () => restoredRecommendSession?.showResults ?? false
  );
  // 추천 코스 필터의 위치(구/동) 선택지 — 공유 코스와 같은 area-code 조회 결과(sharedAreaCodes)를
  // 그대로 재사용한다(탭과 무관한 공용 데이터라 따로 다시 조회할 필요가 없다).
  const recommendGuCode = sharedAreaCodes.find((a) => a.name === filters.gu)?.code ?? "";
  const recommendDongOptions = useDongOptions(recommendGuCode);

  // AI 추천 코스 — /api/courses/recommend 가 필터 조건에 맞춰 즉석에서 설계해준 초안들.
  const [recommendCourses, setRecommendCourses] = useState<RecommendedCourseDraft[]>(
    () => restoredRecommendSession?.courses ?? []
  );
  const [recommendLoading, setRecommendLoading] = useState(false);
  // 장소 페이지의 "이 장소 포함 AI 코스 짜기"(?place=contentid)로 들어온 경우 꼭 넣을 장소.
  const [requiredPlaceId, setRequiredPlaceId] = useState(() => searchParams.get("place") ?? "");
  const [requiredPlaceName, setRequiredPlaceName] = useState("");
  useEffect(() => {
    if (!requiredPlaceId) return;
    let alive = true;
    void (async () => {
      const { createClient } = await import("@/utils/supabase/client");
      const { data } = await createClient()
        .from("tb_place")
        .select("title")
        .eq("contentid", requiredPlaceId)
        .maybeSingle();
      if (alive) setRequiredPlaceName(data?.title ?? "");
    })();
    return () => {
      alive = false;
    };
  }, [requiredPlaceId]);
  const [recommendError, setRecommendError] = useState("");
  const [recommendNotice, setRecommendNotice] = useState(
    () => restoredRecommendSession?.notice ?? ""
  );
  // AI 추천 하루 이용 횟수 — 응답에 실려오는 usage 를 그대로 반영(서버가 실제 제한을 판단).
  const [recommendUsage, setRecommendUsage] = useState<{
    used: number;
    remaining: number;
    limit: number;
  } | null>(null);

  // 배너가 처음 뜰 때부터(추천받기 누르기 전부터) 오늘 사용 현황을 보여준다 — 로그인해야
  // 실제로 추천을 받을 수 있으니, 로그인했을 때만 조회한다(비로그인은 어차피 눌러도
  // requireLoginOrRedirect로 막혀 의미가 없다).
  useEffect(() => {
    if (!user) return;
    let alive = true;
    fetch("/api/courses/recommend")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { usage?: { used: number; remaining: number; limit: number } } | null) => {
        if (alive && json?.usage) setRecommendUsage(json.usage);
      })
      .catch(() => {
        // 조회 실패해도 배너 자체는 기본 문구(하루 3회)로 정상 표시되니 조용히 무시한다.
      });
    return () => {
      alive = false;
    };
  }, [user]);

  // 필터/결과가 바뀔 때마다 세션에 동기화 — 상세 화면(id 있음)에서는 건드리지 않는다.
  useEffect(() => {
    if (id) return;
    saveRecommendSession({
      filters,
      showFilters,
      showResults,
      courses: recommendCourses,
      notice: recommendNotice
    });
  }, [id, filters, showFilters, showResults, recommendCourses, recommendNotice]);

  // 회원 전용인 추천 목록은 비로그인 상태면 항상 비운다 — 보다가 로그아웃했을 때뿐 아니라,
  // (세션에 남아있던 목록이 있는 상태로) 애초에 비로그인으로 추천 탭에 들어왔을 때도 해당된다.
  // authLoading 이 끝나기 전(로그인 여부 아직 미확정)엔 건드리지 않는다 — 안 그러면 실제로는
  // 로그인돼 있는데 세션 확인이 끝나기 전 잠깐의 "user=null" 순간에 목록을 지워버리게 된다.
  // (effect 대신 렌더 중에 조건부로 조정한다 — 조건이 한 번 맞으면 바로 거짓이 되어 반복되지 않는다.)
  if (
    !authLoading &&
    !userId &&
    (showResults || recommendCourses.length > 0 || recommendNotice || recommendError)
  ) {
    setShowResults(false);
    setRecommendCourses([]);
    setRecommendNotice("");
    setRecommendError("");
  }

  const handleRecommend = async () => {
    const returnPath = requiredPlaceId
      ? `/course?tab=recommend&place=${encodeURIComponent(requiredPlaceId)}`
      : "/course?tab=recommend";
    if (!(await requireLoginOrRedirect(user, router, returnPath))) return;
    setShowResults(true);
    setRecommendLoading(true);
    setRecommendError("");
    setRecommendNotice("");
    setRecommendCourses([]);
    try {
      const res = await fetch("/api/courses/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessibility: filters.accessibility,
          themes: filters.themes,
          gu: recommendGuCode,
          dong: filters.dong,
          headcount: filters.headcount,
          dateFrom: filters.dateFrom,
          dateTo: filters.dateTo,
          placeContentId: requiredPlaceId || undefined
        })
      });
      const json = (await res.json()) as {
        courses?: RecommendedCourseDraft[];
        message?: string;
        error?: string;
        usage?: { used: number; remaining: number; limit: number };
      };
      if (json.usage) setRecommendUsage(json.usage);
      if (!res.ok) {
        setRecommendError(json.error ?? "코스를 추천받지 못했어요. 잠시 뒤 다시 시도해 주세요.");
        return;
      }
      // 응답엔 기간이 없으니, 요청에 실었던 dateFrom/dateTo를 그대로 각 카드에 붙여둔다 —
      // 미리보기 상세에 "기간"으로 보여주고, "내 코스에 추가" 시 그대로 저장하기 위해서다.
      // 시작일만 골랐다면 코스 일수만큼 종료일을 채워, 저장 후에도 기간이 비지 않게 한다.
      const courses = (json.courses ?? []).map((course) => ({
        ...course,
        ...resolveRecommendedCoursePeriod(filters.dateFrom, filters.dateTo, course.days.length)
      }));
      setRecommendCourses(courses);
      setRecommendNotice(
        courses.length === 0 ? (json.message ?? "조건에 맞는 코스를 찾지 못했어요.") : ""
      );
    } catch {
      setRecommendError("코스를 추천받는 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setRecommendLoading(false);
    }
  };

  // 코스 상세 → 뒤로가기로 돌아왔을 때, 클릭했던 코스 카드가 보이는 위치로 스크롤 복원.
  // 무한 스크롤이라 그 카드가 아직 로드 안 됐을 수 있어, 못 찾으면 다음 페이지를 더 불러와 재시도한다.
  // sessionStorage 는 "이 컴포넌트가 처음 마운트될 때" 딱 한 번만 읽어 고정한다 — 매 렌더/effect 마다
  // 다시 읽으면, 카드를 클릭해 상세로 "들어가는" 순간(아직 이 컴포넌트가 언마운트되기 전) 방금 자신이
  // 저장한 값을 곧바로 다시 읽어 스스로 소비해버리는 경쟁 상태가 생긴다(진짜 "뒤로가기"가 아닌데도).
  // 이 Course() 함수는 /course(목록)와 /course/[id](상세) 양쪽에서 재사용되므로, id 가 있을 때
  // (=상세 페이지로 새로 마운트됐을 때)는 애초에 읽지도, 복원 로직을 돌리지도 않는다.
  const [pendingRestore] = useState(() => (id ? null : readCourseListReturn()));
  useEffect(() => {
    if (id) return;
    if (!pendingRestore || pendingRestore.tab !== activeTab) return;
    if (pendingRestore.tab === "shared" && sharedCoursesLoading) return;
    if (pendingRestore.tab === "my" && myCoursesLoading) return;

    const el = document.querySelector(`[data-course-id="${pendingRestore.courseId}"]`);
    if (el) {
      el.scrollIntoView({ block: "center" });
      clearCourseListReturn();
      return;
    }
    // 최신 loadMore 는 ref 로 부른다(effect 본문에서 상태 변경 함수를 직접 부르지 않도록).
    if (pendingRestore.tab === "shared" && sharedHasMore) {
      void loadMoreSharedCoursesRef.current();
      return;
    }
    if (pendingRestore.tab === "my" && myHasMore) {
      void loadMoreMyCoursesRef.current();
      return;
    }
    // 더 불러올 게 없는데도 못 찾았다면(삭제됐거나 필터에 걸림) 저장했던 좌표로라도 복원.
    window.scrollTo(0, pendingRestore.scrollY);
    clearCourseListReturn();
  }, [
    id,
    pendingRestore,
    activeTab,
    sharedCoursesLoading,
    myCoursesLoading,
    sharedDbCourses,
    myDbCourses,
    sharedHasMore,
    myHasMore,
    loadMoreSharedCourses,
    loadMoreMyCourses
  ]);

  // 카드 미리보기(사진 콜라주 / 경유지 노선도) — 보이는 목록의 코스만 조회한다.
  const previewStopsFor = useCoursePreviewStops(
    id
      ? []
      : activeTab === "shared"
        ? sharedDbCourses.map((c) => c.course_id)
        : activeTab === "my"
          ? myDbCourses.map((c) => c.course_id)
          : []
  );
  const recommendStopsFor = useRecommendedPreviewStops(
    !id && activeTab === "recommend" ? recommendCourses : []
  );
  // 카드 요약의 "확인 n/N" — 보이는 카드 경유지의 무장애 원문을 한 번에 조회한다.
  const visibleCardContentIds = id
    ? []
    : activeTab === "recommend"
      ? recommendCourses.flatMap((c) => c.days.flatMap((d) => d.places.map((p) => p.contentId)))
      : (activeTab === "shared" ? sharedDbCourses : myDbCourses).flatMap((c) =>
          (previewStopsFor(c.course_id) ?? []).map((stop) => stop.contentId)
        );
  const cardAccessFor = useStopAccess(visibleCardContentIds);
  const filterOptions = useFilterOptions();

  // 당겨서 새로고침 — 지금 탭의 첫 페이지를 다시 받는다(목록은 skeleton 없이 제자리에서 교체).
  // 필터 세대를 올려 진행 중이던 조회·더보기 응답이 덮어쓰지 않게 한다. AI 추천은 호출 비용이 있어 제외.
  const refreshList = async () => {
    if (activeTab === "shared") {
      const generation = ++sharedGenerationRef.current;
      sharedLoadingMoreInFlightRef.current = false;
      const requestKey = sharedFilterKey;
      try {
        const { items, hasMore } = await fetchSharedCourses(0, SHARED_PAGE_SIZE, {
          accessibility: sharedFilters.accessibility,
          themes: sharedFilters.themes,
          favoritesOnly: sharedFilters.favoritesOnly,
          gu: sharedGuCode,
          dong: sharedFilters.dong,
          headcount: sharedFilters.headcount,
          dateFrom: sharedFilters.dateFrom,
          dateTo: sharedFilters.dateTo,
          minRating: sharedFilters.minRating,
          sort: sharedSort
        });
        if (sharedGenerationRef.current !== generation) return;
        setSharedCoursesError("");
        setSharedDbCourses(items);
        setSharedHasMore(hasMore);
      } catch (e) {
        if (sharedGenerationRef.current !== generation) return;
        console.error("[course] 공유 코스 조회 실패", e);
        setSharedCoursesError("공유 코스를 불러오지 못했어요.");
      } finally {
        if (sharedGenerationRef.current === generation) {
          setSharedLoadedKey(requestKey);
          setSharedLoadingMoreKey(null);
        }
      }
      return;
    }
    if (activeTab === "my" && userId && myRequestKey) {
      const generation = ++myGenerationRef.current;
      myLoadingMoreInFlightRef.current = false;
      const requestKey = myRequestKey;
      try {
        const page = await loadMyCoursesPage(0, MY_COURSES_PAGE_SIZE);
        if (myGenerationRef.current !== generation) return;
        setMyCoursesError("");
        setMyDbCourses(page.courses);
        setCourseLikeCounts(page.likeCounts);
        setCourseMeta(page.meta);
        setCourseHashtags(page.hashtags);
        setCourseRatings(page.ratings);
        setMyHasMore(page.hasMore);
      } catch (e) {
        if (myGenerationRef.current !== generation) return;
        setMyCoursesError(e instanceof Error ? e.message : String(e));
      } finally {
        if (myGenerationRef.current === generation) {
          setMyLoadedKey(requestKey);
          setMyLoadingMoreKey(null);
        }
      }
    }
  };

  if (id) return <CourseDetail id={id} />;

  // 공유 코스 helpers — 필터 패널 조작은 전부 draft 에만 반영한다.
  const setShared = <K extends keyof Filters>(key: K, val: Filters[K]) =>
    setSharedFilterDraft((prev) => ({ ...prev, [key]: val }));
  const toggleSharedList = (key: "themes" | "accessibility", item: string) =>
    setSharedFilterDraft((prev) => {
      const list = prev[key] as string[];
      return {
        ...prev,
        [key]: list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
      };
    });
  // "검색" 버튼을 눌러야 draft 가 실제 조회에 쓰이는 sharedFilters 로 반영된다.
  const applySharedFilters = () => {
    setSharedFilters(sharedFilterDraft);
  };
  const resetShared = () => {
    setSharedFilterDraft(DEFAULT_FILTERS);
    setSharedFilters(DEFAULT_FILTERS);
  };
  const sharedFilterCount = [
    sharedFilters.accessibility.length > 0,
    sharedFilters.gu,
    sharedFilters.themes.length > 0,
    sharedFilters.headcount > 1,
    sharedFilters.dateFrom || sharedFilters.dateTo,
    sharedFilters.minRating > 0,
    sharedFilters.favoritesOnly
  ].filter(Boolean).length;
  // 접근성/테마/위치/인원/일정/별점/즐겨찾기 모두 서버에서 이미 필터링해 내려온다.
  const filteredShared = sharedDbCourses;

  // 내 코스 helpers — 공유 코스와 동일한 패턴.
  const setMy = <K extends keyof Filters>(key: K, val: Filters[K]) =>
    setMyFilterDraft((prev) => ({ ...prev, [key]: val }));
  const toggleMyList = (key: "themes" | "accessibility", item: string) =>
    setMyFilterDraft((prev) => {
      const list = prev[key] as string[];
      return {
        ...prev,
        [key]: list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
      };
    });
  const applyMyFilters = () => {
    setMyFilters(myFilterDraft);
  };
  const resetMy = () => {
    setMyFilterDraft(DEFAULT_FILTERS);
    setMyFilters(DEFAULT_FILTERS);
  };
  const myFilterCount = [
    myFilters.accessibility.length > 0,
    myFilters.gu,
    myFilters.themes.length > 0,
    myFilters.headcount > 1,
    myFilters.dateFrom || myFilters.dateTo,
    myFilters.minRating > 0,
    myFilters.favoritesOnly
  ].filter(Boolean).length;

  // 추천 코스 helpers
  const set = <K extends keyof Filters>(key: K, val: Filters[K]) =>
    setFilters((prev) => ({ ...prev, [key]: val }));
  const toggleList = (key: "themes" | "accessibility", item: string) =>
    setFilters((prev) => {
      const list = prev[key] as string[];
      return {
        ...prev,
        [key]: list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
      };
    });
  const resetAll = () => {
    setFilters(DEFAULT_FILTERS);
    setShowResults(false);
    setRecommendCourses([]);
    setRecommendError("");
    setRecommendNotice("");
    // 세션 동기화 effect가 위 상태 변화를 그대로 sessionStorage에도 반영한다.
  };
  const activeFilterCount = [
    filters.accessibility.length > 0,
    filters.gu,
    filters.themes.length > 0,
    filters.headcount > 1,
    filters.dateFrom || filters.dateTo
  ].filter(Boolean).length;
  // AI 추천 히어로의 조건 칩 — 고른 조건을 이름으로 보여준다(코드 → 이름).
  const nameOf = (list: { code: string; name: string }[], code: string) =>
    list.find((o) => o.code === code)?.name ?? code;
  const recommendConditionChips = [
    ...filters.accessibility.map((c) => nameOf(filterOptions.accessibility, c)),
    ...filters.themes.map((c) => nameOf(filterOptions.themes, c)),
    filters.gu ? [filters.gu, filters.dong].filter(Boolean).join(" ") : "",
    filters.headcount > 1 ? `${filters.headcount}명` : "",
    formatCourseDateRange(filters.dateFrom, filters.dateTo) ?? ""
  ].filter(Boolean);
  const tabLabels = { shared: "공유", recommend: "추천", my: "내 코스" } as const;
  const courseCardClass =
    "surface-group pressable animate-rise focus-visible:ring-ring block p-4 focus-visible:ring-2 focus-visible:outline-none";
  const filterPanelClass = "surface-group animate-rise space-y-4 p-5";
  const primaryButtonClass =
    "bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable focus-visible:ring-ring text-subheading flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50";
  const loadingMore = (
    <>
      <span className="skeleton h-2 w-2 rounded-full" />
      <span className="text-steel text-label">불러오는 중…</span>
    </>
  );
  const quota = recommendUsage
    ? Math.min(1, Math.max(0, recommendUsage.used / Math.max(1, recommendUsage.limit)))
    : 0;
  return (
    <PullToRefresh
      onRefresh={refreshList}
      disabled={activeTab === "recommend" || (activeTab === "my" && !user)}
    >
      <div className="space-y-3 pb-4">
        {/* 큰 제목 — 캔버스 위. 오른쪽은 코스 만들기 */}
        <div className="flex items-center justify-between gap-3 pt-1 sm:pt-3">
          <h1 className="text-ink text-title">코스</h1>
          <button
            type="button"
            onClick={goCreateCourse}
            className="bg-elevated text-ink hover:bg-elevated-pressed pressable focus-visible:ring-ring text-label inline-flex min-h-11 items-center gap-1 rounded-full pr-4 pl-3 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
          >
            <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            코스 만들기
          </button>
        </div>

        {/* 세그먼트 — 헤더 바로 아래 고정. 회색 트랙 + 흰 선택 알약 */}
        <div className="bg-canvas sticky top-14 z-30 -mx-4 px-4 py-2 md:top-16 md:-mx-6 md:px-6">
          <div
            className="bg-ink/[0.06] grid grid-cols-3 gap-1 rounded-2xl p-1 md:max-w-md"
            role="tablist"
            aria-label="코스 목록 종류"
          >
            {(["shared", "recommend", "my"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={`focus-visible:ring-ring text-body flex min-h-11 items-center justify-center gap-1 rounded-xl px-2 whitespace-nowrap transition-[background-color,color,box-shadow] focus-visible:ring-2 focus-visible:outline-none ${
                  activeTab === tab
                    ? "bg-elevated text-ink font-bold shadow-[0_1px_3px_rgb(0_0_0/0.08)]"
                    : "text-steel hover:text-ink font-medium"
                }`}
              >
                {tab === "recommend" && (
                  <Sparkles
                    className={`h-4 w-4 ${activeTab === tab ? "text-accent" : ""}`}
                    strokeWidth={2.25}
                    aria-hidden="true"
                  />
                )}
                {tabLabels[tab]}
              </button>
            ))}
          </div>
        </div>

        {/* Shared Courses Tab */}
        {activeTab === "shared" && (
          <div className="space-y-3">
            <CourseListToolbar
              filterOpen={showSharedFilters}
              filterCount={sharedFilterCount}
              onToggleFilter={() => {
                // 열 때는 draft 를 현재 적용된 값으로 다시 맞춰서, 이전에 검색 없이 만지다 만
                // 값이 남아있지 않게 한다.
                if (!showSharedFilters) setSharedFilterDraft(sharedFilters);
                setShowSharedFilters(!showSharedFilters);
              }}
              onReset={resetShared}
              showReset={sharedFilterCount > 0}
              sort={{ value: sharedSort, onChange: setSharedSort }}
            />

            {showSharedFilters && (
              <div className={filterPanelClass}>
                <FilterFields
                  filters={sharedFilterDraft}
                  set={setShared}
                  toggleList={toggleSharedList}
                  guOptions={sharedAreaCodes.map((a) => a.name)}
                  dongOptions={sharedDongOptions}
                />
                <button onClick={applySharedFilters} className={primaryButtonClass}>
                  검색
                </button>
              </div>
            )}

            {sharedCoursesError || sharedCoursesLoading ? null : (
              <p className="text-steel text-label tabular px-1">
                <span className="text-ink font-bold">{filteredShared.length}개</span> 코스
                {sharedFilterCount > 0 && "를 찾았어요"}
              </p>
            )}

            {sharedCoursesError ? (
              <CourseEmptyState
                visual="warning"
                tone="error"
                message={sharedCoursesError}
                detail="잠시 후 다시 시도하거나 필터를 초기화해 주세요."
                actionLabel="다시 불러오기"
                onAction={() => void refreshList()}
              />
            ) : sharedCoursesLoading ? (
              <CourseListSkeleton />
            ) : filteredShared.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredShared.map((course, i) => (
                  <Link
                    key={course.course_id}
                    href={`/course/${course.course_id}`}
                    data-course-id={course.course_id}
                    aria-label={buildCourseCardSpokenLabel({
                      title: course.course_nm,
                      rating: course.average_rating,
                      likeCount: course.like_count,
                      author: formatCourseAuthorName(course.author_nickname),
                      authorRole: course.author_role === "admin" ? "admin" : "user",
                      hashtags: course.hashtags,
                      startDate: course.startdate,
                      endDate: course.enddate,
                      placeCount: course.place_count,
                      registDate: course.registtime,
                      updateDate: course.updatetime
                    })}
                    onClick={() =>
                      saveCourseListReturn(
                        "shared",
                        course.course_id,
                        sharedFilters,
                        showSharedFilters,
                        sharedSort
                      )
                    }
                    className={courseCardClass}
                    style={{ "--stagger": Math.min(i, 8) } as CSSProperties}
                  >
                    <CourseCardBody
                      title={course.course_nm}
                      authorType={course.author_role === "admin" ? "admin" : "user"}
                      author={course.author_nickname}
                      placeCount={course.place_count}
                      startDate={course.startdate}
                      endDate={course.enddate}
                      rating={course.average_rating}
                      likeCount={course.like_count}
                      hashtags={course.hashtags}
                      stops={previewStopsFor(course.course_id)}
                      routeSummary={summarizePreviewStops(
                        previewStopsFor(course.course_id),
                        cardAccessFor
                      )}
                    />
                  </Link>
                ))}
              </div>
            ) : (
              <CourseEmptyState
                visual="search"
                message="조건에 맞는 코스가 없어요"
                detail={sharedFilterCount > 0 ? "필터를 줄이면 더 많이 보여요" : undefined}
                actionLabel={sharedFilterCount > 0 ? "필터 초기화" : undefined}
                onAction={resetShared}
              />
            )}

            {/* 무한 스크롤 sentinel — 화면에 보이면 자동으로 다음 페이지 로드.
              초기 조회 중에는 sentinel 을 아예 렌더하지 않아 그 순간 발화하는 일이 없게 한다. */}
            {sharedHasMore && !sharedCoursesLoading && (
              <div ref={setSharedSentinel} className="flex items-center justify-center gap-2 py-6">
                {sharedCoursesLoadingMore && loadingMore}
              </div>
            )}
          </div>
        )}

        {/* Recommend Tab */}
        {activeTab === "recommend" && (
          <div className="space-y-3">
            {/* AI 추천 — 조건 + 오늘 사용량 + 추천받기(이 탭의 주 행동) */}
            <section
              className="surface-group animate-rise relative overflow-hidden p-5"
              aria-label="AI 코스 추천"
            >
              {/* 다유 히어로 — 캐릭터 + 반짝이 아이콘. 옅은 accent 원으로 깊이만 준다 */}
              <span
                aria-hidden="true"
                className="bg-accent-soft pointer-events-none absolute -top-16 -right-14 h-48 w-48 rounded-full opacity-70"
              />
              <div className="relative flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-accent text-caption inline-flex items-center gap-1 font-bold">
                    <SymbolIcon name="sparkles" size={16} />
                    AI 코스 추천
                  </p>
                  <h2 className="text-ink text-heading mt-1 break-keep">
                    다유가 조건에 맞춰
                    <br />
                    코스를 짜 드려요
                  </h2>
                  <p className="text-steel text-label mt-1 break-keep">
                    최대 5개 · 이동 편의 정보 반영
                  </p>
                </div>
                <div className="relative shrink-0" aria-hidden="true">
                  <Mascot size={96} float />
                  <SymbolIcon name="sparkles" size={30} className="absolute -top-1 -left-3" />
                </div>
              </div>

              {requiredPlaceId ? (
                <div className="bg-surface relative mt-4 flex items-center gap-2 rounded-2xl py-1 pr-1 pl-4">
                  <p className="text-ink text-label min-w-0 flex-1 font-semibold break-keep">
                    {requiredPlaceName || "고른 장소"} 포함해서 추천
                  </p>
                  <button
                    type="button"
                    onClick={() => setRequiredPlaceId("")}
                    aria-label={`${requiredPlaceName || "고른 장소"} 빼기`}
                    className="pressable text-steel hover:text-ink flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}

              {/* 조건 칩 — 지금 고른 조건을 한눈에. 없으면 "대전 전체" */}
              <ul className="relative mt-4 flex flex-wrap gap-1.5" aria-label="선택한 추천 조건">
                {(recommendConditionChips.length > 0
                  ? recommendConditionChips
                  : ["대전 전체", "조건 없음"]
                ).map((label) => (
                  <li
                    key={label}
                    className={`text-label rounded-full px-3 py-1.5 font-semibold ${
                      recommendConditionChips.length > 0
                        ? "bg-accent-soft text-accent-soft-foreground"
                        : "bg-surface text-steel"
                    }`}
                  >
                    {label}
                  </li>
                ))}
              </ul>

              {/* 조건 — 행 하나로 접어 두고, 펼치면 카드 안에서 바로 고른다 */}
              <div className="border-hairline-soft relative mt-4 border-t pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFilters(!showFilters)}
                    aria-expanded={showFilters}
                    className="pressable-row focus-visible:ring-ring -mx-2 flex min-h-12 flex-1 items-center gap-2 rounded-xl px-2 text-left focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <SlidersHorizontal
                      className="text-slate h-5 w-5 shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span className="text-ink text-subheading">추천 조건</span>
                    <span
                      className={`text-label tabular ml-auto ${activeFilterCount > 0 ? "text-accent font-bold" : "text-steel"}`}
                    >
                      {activeFilterCount > 0 ? `${activeFilterCount}개 선택` : "선택 안 함"}
                    </span>
                    <ChevronDown
                      className={`text-steel h-5 w-5 shrink-0 transition-transform ${showFilters ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </button>
                  {(activeFilterCount > 0 || showResults) && (
                    <button
                      type="button"
                      onClick={resetAll}
                      className="bg-surface text-slate pressable focus-visible:ring-ring text-label inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      초기화
                    </button>
                  )}
                </div>
                {showFilters && (
                  <div className="pt-3 pb-1">
                    <FilterFields
                      filters={filters}
                      set={set}
                      toggleList={toggleList}
                      guOptions={sharedAreaCodes.map((a) => a.name)}
                      dongOptions={recommendDongOptions}
                      hideRating
                      hideFavorites
                    />
                  </div>
                )}
              </div>

              {/* 오늘 사용량 — 작은 진행 막대 */}
              <div className="mt-3">
                <div className="text-label flex items-center justify-between">
                  <span className="text-steel">오늘 추천</span>
                  <span className="text-ink tabular font-semibold">
                    {recommendUsage
                      ? `${recommendUsage.used} / ${recommendUsage.limit}회`
                      : "하루 3회"}
                  </span>
                </div>
                <div
                  className="bg-surface mt-1.5 h-1.5 overflow-hidden rounded-full"
                  role="progressbar"
                  aria-label="오늘 AI 추천 사용량"
                  aria-valuemin={0}
                  aria-valuemax={recommendUsage?.limit ?? 3}
                  aria-valuenow={recommendUsage?.used ?? 0}
                >
                  <div
                    className="bg-accent h-full rounded-full transition-[width] duration-300"
                    style={{ width: `${quota * 100}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleRecommend}
                disabled={recommendLoading || recommendUsage?.remaining === 0}
                className={`${primaryButtonClass} mt-4`}
              >
                <Sparkles className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                {recommendLoading
                  ? "설계 중..."
                  : recommendUsage?.remaining === 0
                    ? "오늘 추천을 모두 썼어요"
                    : "추천받기"}
              </button>
            </section>

            {/* 결과 */}
            {showResults ? (
              recommendLoading ? (
                <div className="surface-group relative min-h-64 overflow-hidden" aria-busy="true">
                  <DaiyuCompactLoading
                    title="다유가 코스를 설계하고 있어요"
                    detail="선택한 조건과 이동 편의 정보를 맞춰 장소를 연결하는 중이에요."
                    contained
                  />
                </div>
              ) : recommendError ? (
                <CourseEmptyState
                  visual="warning"
                  tone="error"
                  message={recommendError}
                  actionLabel="다시 시도"
                  onAction={handleRecommend}
                />
              ) : recommendCourses.length > 0 ? (
                <>
                  <div className="px-1">
                    <p className="text-steel text-label tabular">
                      <span className="text-ink font-bold">{recommendCourses.length}개</span> 코스를
                      설계했어요
                    </p>
                    <p className="text-steel text-caption mt-0.5 break-keep">
                      다시 추천받거나 초기화·로그아웃하면 사라져요. 마음에 들면 상세에서 저장하세요.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {recommendCourses.map((course, index) => (
                      <Link
                        key={`${course.title}-${index}`}
                        href={`/course/${AI_PREVIEW_ROUTE_ID}`}
                        data-course-id={index}
                        aria-label={buildCourseCardSpokenLabel({
                          title: course.title,
                          isAiRecommended: true,
                          summary: course.summary,
                          hashtags: course.hashtags,
                          startDate: course.startDate,
                          endDate: course.endDate,
                          dayCount: course.days.length,
                          placeCount: course.placeCount
                        })}
                        onClick={() => {
                          saveAiCoursePreview(course);
                          saveCourseListReturn("recommend", index, filters, showFilters);
                        }}
                        className={courseCardClass}
                        style={{ "--stagger": Math.min(index, 8) } as CSSProperties}
                      >
                        <CourseCardBody
                          title={course.title}
                          authorType="admin"
                          author="다유 AI"
                          placeCount={course.placeCount}
                          startDate={course.startDate}
                          endDate={course.endDate}
                          dayCount={course.days.length}
                          summary={course.summary}
                          hashtags={course.hashtags}
                          stops={recommendStopsFor(course)}
                          routeSummary={summarizePreviewStops(
                            recommendStopsFor(course),
                            cardAccessFor
                          )}
                          ai
                        />
                      </Link>
                    ))}
                  </div>
                </>
              ) : (
                <CourseEmptyState
                  visual="search"
                  message={recommendNotice || "조건에 맞는 코스가 없어요"}
                  actionLabel="필터 초기화"
                  onAction={resetAll}
                />
              )
            ) : null}
          </div>
        )}

        {/* My Courses Tab */}
        {activeTab === "my" && (
          <div className="space-y-3">
            {!user && (
              <CourseEmptyState
                visual="mascot"
                primary
                message="로그인하고 내 코스를 모아 보세요"
                detail="만든 코스와 담아 둔 코스가 여기에 보여요"
                actionLabel="로그인"
                onAction={() => void requireLoginOrRedirect(user, router, "/course?tab=my")}
              />
            )}

            {user && (
              <>
                <CourseListToolbar
                  filterOpen={showMyFilters}
                  filterCount={myFilterCount}
                  onToggleFilter={() => {
                    if (!showMyFilters) setMyFilterDraft(myFilters);
                    setShowMyFilters(!showMyFilters);
                  }}
                  onReset={resetMy}
                  showReset={myFilterCount > 0}
                  sort={{ value: mySort, onChange: setMySort }}
                />

                {showMyFilters && (
                  <div className={filterPanelClass}>
                    <FilterFields
                      filters={myFilterDraft}
                      set={setMy}
                      toggleList={toggleMyList}
                      guOptions={sharedAreaCodes.map((a) => a.name)}
                      dongOptions={myDongOptions}
                    />
                    <button onClick={applyMyFilters} className={primaryButtonClass}>
                      검색
                    </button>
                  </div>
                )}
              </>
            )}

            {user && myCoursesError && (
              <p className="text-label px-1 text-red-600" role="alert">
                목록 조회 실패: {myCoursesError}
              </p>
            )}
            {user && !myCoursesError && !myCoursesLoading && myDbCourses.length > 0 && (
              <p className="text-steel text-label tabular px-1">
                <span className="text-ink font-bold">{myDbCourses.length}개</span> 코스
                {myFilterCount > 0 && "를 찾았어요"}
              </p>
            )}
            {user && myCoursesLoading && <CourseListSkeleton />}
            {user &&
              !myCoursesError &&
              !myCoursesLoading &&
              myDbCourses.length === 0 &&
              (myFilterCount > 0 ? (
                <CourseEmptyState
                  visual="search"
                  message="조건에 맞는 코스가 없어요"
                  detail="필터를 줄이면 더 많이 보여요"
                  actionLabel="필터 초기화"
                  onAction={resetMy}
                />
              ) : (
                <CourseEmptyState
                  visual="mascot"
                  primary
                  message="아직 만든 코스가 없어요"
                  detail="가고 싶은 곳을 Day별로 묶어 보세요"
                  actionLabel="새 코스 만들기"
                  onAction={goCreateCourse}
                />
              ))}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {!myCoursesLoading &&
                myDbCourses.map((course, i) => (
                  <Link
                    key={course.course_id}
                    href={`/course/${course.course_id}`}
                    data-course-id={course.course_id}
                    aria-label={buildCourseCardSpokenLabel({
                      title: course.course_nm,
                      isPrivate: course.open_yn === "N",
                      rating: courseRatings[course.course_id] ?? 0,
                      likeCount: courseLikeCounts[course.course_id] ?? 0,
                      author: formatCourseAuthorName(member?.nickname ?? "나"),
                      authorRole: member?.role === "admin" ? "admin" : "user",
                      hashtags: courseHashtags[course.course_id] ?? [],
                      startDate: course.startdate,
                      endDate: course.enddate,
                      placeCount: courseMeta[course.course_id]?.places ?? 0,
                      registDate: course.registtime,
                      updateDate: course.updatetime
                    })}
                    onClick={() =>
                      saveCourseListReturn("my", course.course_id, myFilters, showMyFilters, mySort)
                    }
                    className={courseCardClass}
                    style={{ "--stagger": Math.min(i, 8) } as CSSProperties}
                  >
                    <CourseCardBody
                      title={course.course_nm}
                      authorType={member?.role === "admin" ? "admin" : "user"}
                      author={member?.nickname ?? "나"}
                      placeCount={courseMeta[course.course_id]?.places ?? 0}
                      startDate={course.startdate}
                      endDate={course.enddate}
                      rating={courseRatings[course.course_id] ?? 0}
                      likeCount={courseLikeCounts[course.course_id] ?? 0}
                      hashtags={courseHashtags[course.course_id] ?? []}
                      isPrivate={course.open_yn === "N"}
                      stops={previewStopsFor(course.course_id)}
                      routeSummary={summarizePreviewStops(
                        previewStopsFor(course.course_id),
                        cardAccessFor
                      )}
                      trailing={
                        <button
                          type="button"
                          onClick={(e) => handleDeleteCourse(e, course.course_id)}
                          disabled={deletingCourseId === course.course_id}
                          className="text-steel focus-visible:ring-ring -mt-2.5 -mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
                          aria-label={`${course.course_nm} 코스 삭제`}
                        >
                          <Trash2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                        </button>
                      }
                    />
                  </Link>
                ))}
            </div>

            {/* 무한 스크롤 sentinel — 화면에 보이면 자동으로 다음 페이지 로드 */}
            {myHasMore && (
              <div ref={setMySentinel} className="flex items-center justify-center gap-2 py-6">
                {myCoursesLoadingMore && loadingMore}
              </div>
            )}
          </div>
        )}

        {loginNotice && (
          <div className="bg-ink text-background text-label shadow-float fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2.5 font-semibold whitespace-nowrap">
            로그인 후 이용 가능합니다
          </div>
        )}
      </div>
    </PullToRefresh>
  );
}

const CAUTION_TONE = "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200";

// 타임라인 장소 행의 작은 판정 배지 — 색 + 아이콘 + 글자(색만으로 의미를 전달하지 않는다).
function StopVerdictBadge({ access }: { access: StopAccessibility | null | undefined }) {
  if (access === undefined) {
    return <span className="skeleton mt-1 block h-5 w-20 rounded-md" aria-hidden="true" />;
  }
  const verdict = access?.verdict ?? "unknown";
  const tone =
    verdict === "confirmed"
      ? "bg-accent-soft text-accent-soft-foreground"
      : verdict === "restricted"
        ? CAUTION_TONE
        : verdict === "partial"
          ? "bg-navy-50 text-navy-700"
          : "bg-surface text-steel";
  const Icon =
    verdict === "confirmed" ? CircleCheck : verdict === "restricted" ? TriangleAlert : CircleHelp;
  return (
    <span
      className={`text-caption mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold ${tone}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
      {STOP_VERDICT_LABEL[verdict]}
    </span>
  );
}

// 코스 요약 카드 — 타임라인 앞에서 "이 코스를 휠체어로 다닐 수 있나"를 먼저 판단하게 한다.
// 거리는 직선 거리(실제 이동 거리 아님), 접근성은 불러온 무장애 원문에서 확인된 것만 센다.
function CourseSummaryCard({ summary }: { summary: CourseSummary }) {
  const { stopCount, verdict } = summary;
  const ratio = (n: number) => (stopCount > 0 ? n / stopCount : 0);
  const accessRows = [
    { label: "단차 없는 이동", value: summary.stepFreeConfirmed },
    { label: "장애인 화장실", value: summary.toiletConfirmed }
  ];
  const spokenVerdict = verdict
    ? `${COURSE_VERDICT_TEXT[verdict]}, 확인된 곳 ${summary.stepFreeConfirmed}곳, 전체 ${stopCount}곳`
    : "접근성 정보 불러오는 중";
  return (
    <section aria-labelledby="course-summary-title" className="animate-rise px-5 pb-5">
      <div className="bg-surface rounded-3xl p-4">
        <div className="flex items-center gap-2">
          <SymbolIcon name="compass" size={24} />
          <h3 id="course-summary-title" className="text-ink text-subheading">
            코스 요약
          </h3>
        </div>

        {/* 한 줄 판정 — 판단 우선 */}
        {verdict ? (
          <p
            className={`text-label mt-3 flex flex-wrap items-start gap-x-2 gap-y-0.5 rounded-2xl px-3 py-2.5 font-semibold break-keep ${
              verdict === "all-confirmed"
                ? "bg-accent-soft text-accent-soft-foreground"
                : CAUTION_TONE
            }`}
            data-speakable
            aria-label={spokenVerdict}
          >
            {verdict === "all-confirmed" ? (
              <CircleCheck
                className="mt-px h-4 w-4 shrink-0"
                strokeWidth={2.25}
                aria-hidden="true"
              />
            ) : (
              <TriangleAlert
                className="mt-px h-4 w-4 shrink-0"
                strokeWidth={2.25}
                aria-hidden="true"
              />
            )}
            <span aria-hidden="true" className="min-w-0 flex-1 basis-[9rem]">
              {COURSE_VERDICT_TEXT[verdict]}
            </span>
            <span aria-hidden="true" className="tabular ml-auto shrink-0 whitespace-nowrap">
              확인된 곳 {summary.stepFreeConfirmed}/{stopCount}
            </span>
          </p>
        ) : (
          <div className="skeleton mt-3 h-10 rounded-2xl" aria-label={spokenVerdict} />
        )}

        {/* 숫자 — 장소·일수 / 직선 거리 합 / 가장 긴 구간 */}
        <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-2">
          <div className="bg-elevated rounded-2xl px-3 py-2.5">
            <dt className="text-steel text-caption">장소</dt>
            <dd className="text-ink text-subheading tabular mt-0.5 whitespace-nowrap">
              {stopCount}곳
              <span className="text-steel text-caption font-medium">
                {" "}
                · {summary.dayCount || 1}일
              </span>
            </dd>
          </div>
          <div className="bg-elevated rounded-2xl px-3 py-2.5">
            <dt className="text-steel text-caption">직선 거리</dt>
            <dd className="text-ink text-subheading tabular mt-0.5 whitespace-nowrap">
              {summary.totalStraightM != null
                ? formatStraightDistance(summary.totalStraightM)
                : "-"}
            </dd>
          </div>
          <div className="bg-elevated rounded-2xl px-3 py-2.5">
            <dt className="text-steel text-caption">가장 긴 구간</dt>
            <dd className="text-ink text-subheading tabular mt-0.5 whitespace-nowrap">
              {summary.longestLeg
                ? formatStraightDistance(summary.longestLeg.straightDistanceM)
                : "-"}
            </dd>
          </div>
        </dl>
        {summary.longestLeg && (
          <p className="text-steel text-caption mt-1.5 flex min-w-0 items-center gap-1 px-1">
            <Route className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sr-only">가장 긴 구간</span>
            <span className="truncate">
              Day {summary.longestLeg.day} · {summary.longestLeg.from.name} →{" "}
              {summary.longestLeg.to.name}
            </span>
          </p>
        )}

        {/* 접근성 확인 수 — 확인된 곳 n/N(미확인은 "없음"이 아니라 정보가 없는 것) */}
        <ul className="mt-3 space-y-2.5">
          {accessRows.map((row) => (
            <li key={row.label}>
              <div className="text-label flex flex-wrap items-center justify-between gap-x-2">
                <span className="text-slate font-medium break-keep">{row.label}</span>
                {summary.accessLoaded ? (
                  <span className="text-ink tabular font-semibold whitespace-nowrap">
                    확인 {row.value}/{stopCount}
                    {stopCount - row.value > 0 && (
                      <span className="text-steel font-medium">
                        {" "}
                        · 미확인 {stopCount - row.value}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="skeleton h-4 w-16" aria-hidden="true" />
                )}
              </div>
              <div
                className="bg-elevated mt-1.5 h-1.5 overflow-hidden rounded-full"
                role="progressbar"
                aria-label={`${row.label} 확인된 장소`}
                aria-valuemin={0}
                aria-valuemax={stopCount}
                aria-valuenow={row.value}
              >
                <div
                  className="bg-accent h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${summary.accessLoaded ? ratio(row.value) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        {summary.restrictedCount > 0 && (
          <p className="text-label mt-3 flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200">
            <TriangleAlert className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            제한 정보가 있는 곳 {summary.restrictedCount}곳 — 장소를 눌러 확인하세요
          </p>
        )}
        <p className="text-steel text-caption mt-3 break-keep">
          직선 거리는 실제 이동 거리와 달라요. 접근성은 한국관광공사 무장애 정보 기준이에요.
        </p>
      </div>
    </section>
  );
}

// ── 내 코스 ──────────────────────────────────────────────
type EditDay = CourseDay;

/** 서버의 한국어 안내(시간·기간 검사)는 그대로 보여 주고, 영문 DB·네트워크 오류는 일반 안내로 바꾼다. */
function courseSaveErrorMessage(e: unknown) {
  console.error(e);
  const raw =
    typeof e === "object" && e !== null && "message" in e
      ? String((e as { message: unknown }).message)
      : "";
  return /[가-힣]/.test(raw) ? raw : "잠시 후 다시 시도해 주세요.";
}

function CourseDetail({ id }: { id: string }) {
  const isNew = id === "new";
  const isAiPreview = id === AI_PREVIEW_ROUTE_ID;
  const numId = Number(id);
  const router = useRouter();
  const searchParams = useSearchParams();
  const communityReturnPath = parseCommunityPostReturnPath(searchParams.get("from"));
  const { user } = useAuth();
  const { readAloud } = useAccessibility();

  // 기존 코스 조회 — tb_course + tb_course_detail(+tb_place 조인)로 실제 데이터를 가져온다.
  // AI 추천 미리보기는 DB 대신 sessionStorage 초안에서 만든 값을 쓴다(아래 dbCourse 계산 참고).
  const [fetchedCourse, setDbCourse] = useState<MyCourse | null>(null);
  // 소유 여부는 register(등록자 id)만 저장해두고 user 와 매번 비교해서 판단한다.
  // (로그인 상태값과 별개의 boolean 으로 한 번만 계산해두면 로그아웃해도 갱신되지 않는다.)
  const [courseRegister, setCourseRegister] = useState<string | null>(null);
  const [fetchedCourseLoading, setDbCourseLoading] = useState(!isNew);
  const [fetchedCourseError, setDbCourseError] = useState("");
  // tb_course_like 행 개수(즐겨찾기 수) — 상세화면에서 실시간 조회.
  const [likeCount, setLikeCount] = useState(0);
  // 코스 배지 — 포함된 장소들의 대분류+접근성 종합 상위 3개(개수 내림차순, 동률은 먼저 집계된 순서).
  const [fetchedCourseBadges, setCourseBadges] = useState<{ label: string; count: number }[]>([]);
  // 등록자(닉네임/역할) + 등록일/수정일 — tb_course.register 를 tb_members 에서 조회.
  const [fetchedCourseAuthor, setCourseAuthor] = useState<{
    nickname: string;
    role: "admin" | "user";
    registDate: string;
    updateDate: string | null;
  } | null>(null);

  // tb_course + tb_course_detail(+tb_place 조인) + tb_course_like 개수를 다시 읽어와 dbCourse/likeCount 를 갱신한다.
  // 최초 진입 시와, 편집 저장 직후(수정된 실제 데이터를 다시 반영) 둘 다에 쓴다.
  const loadCourseFromDb = useCallback(
    async (active: () => boolean) => {
      try {
        const { createClient } = await import("@/utils/supabase/client");
        // 처음 진입 땐 이미 로딩 상태로 시작한다. 저장 직후 다시 읽을 때만 로딩/오류를 새로 맞춘다.
        if (active()) {
          setDbCourseLoading(true);
          setDbCourseError("");
        }
        const supabase = createClient();

        const { data: courseRow, error: courseErr } = await supabase
          .from("tb_course")
          .select(
            "course_id, course_nm, open_yn, startdate, enddate, register, registtime, updatetime"
          )
          .eq("course_id", numId)
          .maybeSingle();
        if (courseErr) throw courseErr;
        if (!courseRow) {
          if (active()) setDbCourseError("지워졌거나 비공개로 바뀐 코스예요.");
          return;
        }

        const { data: ownerRow } = await supabase
          .from("tb_members")
          .select("nickname, role")
          .eq("id", courseRow.register)
          .maybeSingle();
        if (active()) {
          setCourseAuthor({
            nickname: ownerRow?.nickname ?? "알 수 없음",
            role: ownerRow?.role === "admin" ? "admin" : "user",
            registDate: formatDotDate(courseRow.registtime),
            updateDate: courseRow.updatetime ? formatDotDate(courseRow.updatetime) : null
          });
        }

        const { count: likeCountResult, error: likeErr } = await supabase
          .from("tb_course_like")
          .select("*", { count: "exact", head: true })
          .eq("course_id", numId);
        if (likeErr) throw likeErr;
        if (active()) setLikeCount(likeCountResult ?? 0);

        const { data: detailRows, error: detailErr } = await supabase
          .from("tb_course_detail")
          .select("detail_id, day, place_id, starthour, endhour")
          .eq("course_id", numId)
          .order("day", { ascending: true })
          .order("detail_id", { ascending: true });
        if (detailErr) throw detailErr;

        const placeIds = [...new Set((detailRows ?? []).map((r) => r.place_id))];
        const placesById = new Map<
          number,
          {
            title: string;
            mapx: string;
            mapy: string;
            contentid: string | number | null;
            lclssystm1: string | null;
            firstimage: string | null;
          }
        >();
        if (placeIds.length > 0) {
          const { data: placeRows, error: placeErr } = await supabase
            .from("tb_place")
            .select("place_id, title, mapx, mapy, contentid, lclssystm1, firstimage")
            .in("place_id", placeIds);
          if (placeErr) throw placeErr;
          for (const p of placeRows ?? []) placesById.set(p.place_id, p);
        }

        // 코스 배지 — 코스에 포함된(중복 없는) 장소들의 대분류(lclssystm1)와 접근성 요약플래그를
        // 종합해서 개수를 세고, 가장 많은 3개만 배지로 보여준다.
        // 빵지순례(BK)는 lclssystm1엔 안 남는 자체 판정 테마라, getBakeryPlaceIds() 를 쓰는
        // /api/theme/bakery-place-ids 를 거쳐 따로 받아와야 한다(그 함수는 server-only 모듈이라
        // 클라이언트 컴포넌트에서 직접 못 부른다).
        const BAKERY_THEME_CODE = "BK";
        const bakeryPlaceIdSet = new Set<number>(
          await fetch("/api/theme/bakery-place-ids")
            .then((r) => r.json())
            .then((d: { placeIds?: number[] }) => d.placeIds ?? [])
            .catch(() => [])
        );
        const themeCodes = [...new Set([...placesById.values()].map((p) => p.lclssystm1))].filter(
          (v): v is string => v != null
        );
        if (placeIds.some((pid) => bakeryPlaceIdSet.has(pid))) themeCodes.push(BAKERY_THEME_CODE);
        const themeLabelByCode = new Map<string, string>();
        if (themeCodes.length > 0) {
          const { data: codeRows, error: codeErr } = await supabase
            .from("tb_code")
            .select("code_id, code_nm")
            .eq("code_group", "LCLSSYSTM1")
            .in("code_id", themeCodes);
          if (codeErr) throw codeErr;
          for (const c of codeRows ?? []) themeLabelByCode.set(c.code_id, c.code_nm);
        }

        const contentIds = [
          ...new Set(
            [...placesById.values()]
              .map((p) => (p.contentid != null && p.contentid !== "" ? String(p.contentid) : null))
              .filter((v): v is string => v != null)
          )
        ];
        const bfFlagsByContentId = new Map<
          string,
          { has_blind: boolean; has_deaf: boolean; has_gait: boolean; has_infant: boolean }
        >();
        if (contentIds.length > 0) {
          const { data: bfRows, error: bfErr } = await supabase
            .from("tb_place_barrierfree")
            .select(
              "contentid, has_blind, has_deaf, has_gait, has_infant, restroom, wheelchair, publictransport, route, exit, elevator"
            )
            .in("contentid", contentIds);
          if (bfErr) throw bfErr;
          for (const b of bfRows ?? []) bfFlagsByContentId.set(String(b.contentid), b);
          // 코스 요약(이동·화장실 확인 수)도 같은 행으로 판정해 둔다 — 따로 다시 조회하지 않게.
          primeStopAccessCache(
            contentIds,
            (bfRows ?? []) as unknown as ({ contentid: string | number } & CourseAccessFields)[]
          );
        }

        const badgeCounts = new Map<string, number>();
        const bumpBadge = (label: string | null | undefined) => {
          if (!label) return;
          badgeCounts.set(label, (badgeCounts.get(label) ?? 0) + 1);
        };
        for (const [pid, p] of placesById.entries()) {
          if (p.lclssystm1) bumpBadge(themeLabelByCode.get(p.lclssystm1));
          if (bakeryPlaceIdSet.has(pid)) bumpBadge(themeLabelByCode.get(BAKERY_THEME_CODE));
          const contentId = p.contentid != null && p.contentid !== "" ? String(p.contentid) : null;
          const flags = contentId != null ? bfFlagsByContentId.get(contentId) : undefined;
          if (flags?.has_blind) bumpBadge("시각장애");
          if (flags?.has_deaf) bumpBadge("청각장애");
          if (flags?.has_gait) bumpBadge("보행장애");
          if (flags?.has_infant) bumpBadge("영유아");
        }
        const topBadges = [...badgeCounts.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([label, count]) => ({ label, count }));
        if (active()) setCourseBadges(topBadges);

        const dayMap = new Map<number, CoursePlace[]>();
        for (const r of detailRows ?? []) {
          const place = placesById.get(r.place_id);
          const list = dayMap.get(r.day) ?? [];
          list.push({
            id: r.detail_id,
            name: place?.title ?? "알 수 없는 장소",
            startHour: r.starthour,
            endHour: r.endhour,
            placeId: r.place_id,
            lat: place ? Number(place.mapy) : undefined,
            lng: place ? Number(place.mapx) : undefined,
            // /api/tourism/detail 은 tb_place.contentid(TourAPI id)로 조회한다 — place_id(내부 PK)와는 다른 값.
            contentId:
              place?.contentid != null && place.contentid !== ""
                ? String(place.contentid)
                : undefined,
            categoryCode: place?.lclssystm1 ?? null,
            image: normalizeCourseImage(place?.firstimage)
          });
          dayMap.set(r.day, list);
        }
        const days: CourseDay[] =
          dayMap.size > 0
            ? [...dayMap.entries()]
                .sort((a, b) => a[0] - b[0])
                .map(([day, places]) => ({ day, places }))
            : [{ day: 1, places: [] }];

        // 코스 별점 — 후기 게시판(board_id=1)의 course_rating 평균. 후기가 없으면 0.0.
        const { data: ratingRows, error: ratingErr } = await supabase
          .from("tb_post")
          .select("course_rating")
          .eq("course_id", numId)
          .eq("board_id", 1)
          .eq("use_yn", true)
          .not("course_rating", "is", null);
        if (ratingErr) throw ratingErr;
        const ratedRows = (ratingRows ?? []) as { course_rating: number }[];
        const averageRating =
          ratedRows.length > 0
            ? Math.round(
                (ratedRows.reduce((sum, r) => sum + r.course_rating, 0) / ratedRows.length) * 10
              ) / 10
            : 0;

        if (!active()) return;
        setDbCourse({
          id: courseRow.course_id,
          title: courseRow.course_nm,
          duration: days.length > 1 ? `${days.length}일` : "반일",
          isPrivate: courseRow.open_yn !== "Y",
          rating: averageRating,
          likes: 0,
          tags: [],
          days,
          // startdate/enddate 는 DB 에서 timestamptz("2026-08-03T00:00:00+00:00")로 오므로,
          // <input type="date"> 가 인식하는 "YYYY-MM-DD" 로 미리 잘라둔다.
          // (안 자르면 편집 화면의 기간 입력란이 값을 인식 못 해 빈 채로 보인다.)
          startDate: courseRow.startdate ? String(courseRow.startdate).slice(0, 10) : undefined,
          endDate: courseRow.enddate ? String(courseRow.enddate).slice(0, 10) : undefined
        });
        setCourseRegister(courseRow.register);
      } catch (error) {
        console.error("코스 불러오기 실패", error);
        if (active()) setDbCourseError("코스를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.");
      } finally {
        if (active()) setDbCourseLoading(false);
      }
    },
    [numId]
  );

  useEffect(() => {
    if (isNew || isAiPreview || Number.isNaN(numId)) return;
    let alive = true;
    // 비동기 흐름 안에서 부른다 — 상태 변경은 모두 await 이후(연쇄 렌더 없음)에 일어난다.
    void (async () => {
      await Promise.resolve();
      if (alive) await loadCourseFromDb(() => alive);
    })();
    return () => {
      alive = false;
    };
  }, [isNew, isAiPreview, numId, loadCourseFromDb]);

  // AI 추천 미리보기 — 아직 tb_course 에 저장 안 된 초안이라 DB 조회 대신
  // 목록에서 카드를 누를 때 sessionStorage 에 넣어둔 draft 를 그대로 읽어와 dbCourse 에 채운다.
  // 이렇게 채워 넣기만 하면 "내 코스에 추가" 버튼 등 나머지 로직은 실제 코스일 때와 동일하게 동작한다.
  // sessionStorage 는 서버 렌더에 없으므로 useSyncExternalStore 로 읽는다 — 서버/하이드레이션 중엔
  // undefined(아직 모름)라 "불러오는 중"을 보여주고, 클라이언트에선 초안 문자열 또는 null(없음).
  const aiPreviewRaw = useSyncExternalStore<string | null | undefined>(
    noopSubscribe,
    () => (isAiPreview ? readAiCoursePreviewRaw() : null),
    () => undefined
  );
  const aiPreviewDraft = useMemo(() => parseAiCoursePreview(aiPreviewRaw), [aiPreviewRaw]);
  const aiPreviewCourse = useMemo<MyCourse | null>(() => {
    if (!aiPreviewDraft) return null;
    const draft = aiPreviewDraft;
    return {
      id: 0,
      title: draft.title,
      duration: `${draft.days.length}일`,
      isPrivate: true,
      rating: 0,
      likes: 0,
      tags: [],
      startDate: draft.startDate,
      endDate: draft.endDate,
      days: draft.days.map((day) => ({
        day: day.day,
        places: day.places.map((place, index) => ({
          id: index,
          name: place.name,
          startHour: place.startHour,
          endHour: place.endHour,
          placeId: place.placeId,
          lat: place.lat,
          lng: place.lng,
          contentId: place.contentId,
          categoryCode: place.categoryCode
        }))
      }))
    };
  }, [aiPreviewDraft]);

  const dbCourse = isAiPreview ? aiPreviewCourse : fetchedCourse;
  const dbCourseLoading = isAiPreview ? aiPreviewRaw === undefined : fetchedCourseLoading;
  const dbCourseError = isAiPreview
    ? aiPreviewRaw !== undefined && !aiPreviewDraft
      ? "추천 코스 미리보기를 찾을 수 없어요. 추천 코스 목록에서 다시 눌러 주세요."
      : ""
    : fetchedCourseError;
  const courseBadges = isAiPreview
    ? (aiPreviewDraft?.hashtags ?? []).map((label) => ({ label, count: 0 }))
    : fetchedCourseBadges;
  // 목록 카드와 같은 표기 — 만든 주체는 나 자신이 아니라 다유 AI다(등록일은 저장 전이라 숨긴다).
  const courseAuthor = isAiPreview
    ? aiPreviewDraft
      ? { nickname: "다유 AI", role: "admin" as const, registDate: "", updateDate: null }
      : null
    : fetchedCourseAuthor;

  const isOwned = isNew || (!!user && courseRegister === user.id);

  const baseCourseData: MyCourse = isNew
    ? {
        id: 0,
        title: "",
        duration: "1일",
        isPrivate: true,
        rating: 0,
        likes: 0,
        tags: [],
        days: [{ day: 1, places: [] }]
      }
    : (dbCourse ?? {
        id: numId,
        title: dbCourseLoading ? "불러오는 중..." : "코스를 찾을 수 없어요",
        duration: "1일",
        isPrivate: false,
        rating: 0,
        likes: 0,
        tags: [],
        days: [{ day: 1, places: [] }]
      });

  const [activeDay, setActiveDay] = useState(1);
  // 장소 검색으로 추가된(좌표 직접 보유) 코스 항목의 지도 노드를 클릭했을 때의 상세 보기.
  // 뒤로가기 시 코스 편집 패널로 바로 복귀한다.
  const [selectedSearchPlace, setSelectedSearchPlace] = useState<CoursePlace | null>(null);
  // 상세 응답은 어느 contentId 의 것인지와 함께 저장한다 — 지금 선택한 장소의 응답이 아직 안 왔으면
  // 로딩, 장소에 contentId 가 없으면 상세 없음으로 계산된다.
  const [selectedSearchDetailState, setSelectedSearchDetailState] = useState<{
    contentId: string;
    detail: TourismDetail | null;
  } | null>(null);
  const selectedContentId = selectedSearchPlace?.contentId ?? null;
  const selectedSearchDetail =
    selectedContentId && selectedSearchDetailState?.contentId === selectedContentId
      ? selectedSearchDetailState.detail
      : null;
  const selectedSearchDetailLoading =
    selectedContentId != null && selectedSearchDetailState?.contentId !== selectedContentId;
  const {
    routePath,
    routeGuide,
    routeOrigin,
    routeOriginPhase,
    selectedRouteId,
    placeRouteActive,
    handleBeginRoute,
    handlePickOrigin,
    handleChangeOrigin,
    handleDismissRoute,
    handleStartRoute
  } = usePlaceRouteGuide();
  const coursePlaceDestination =
    selectedSearchPlace?.lat != null && selectedSearchPlace.lng != null
      ? {
          lat: selectedSearchPlace.lat,
          lng: selectedSearchPlace.lng,
          name: selectedSearchPlace.name
        }
      : null;
  const [isEditing, setIsEditing] = useState(isNew);
  const [dayGuidePickerOpen, setDayGuidePickerOpen] = useState(false);
  const [dayGuideMode, setDayGuideMode] = useState<RouteMode | null>(null);
  const [dayGuideLoading, setDayGuideLoading] = useState(false);
  const [dayGuideError, setDayGuideError] = useState<string | null>(null);
  const [dayGuideDistanceM, setDayGuideDistanceM] = useState<number | null>(null);
  const [dayGuideDurationSec, setDayGuideDurationSec] = useState<number | null>(null);
  const [dayGuideTollFare, setDayGuideTollFare] = useState<number | null>(null);
  const [dayGuideRouteOptions, setDayGuideRouteOptions] = useState<RouteOption[] | null>(null);
  const [dayGuideSelectedRouteId, setDayGuideSelectedRouteId] = useState("0");
  const [dayGuideShowTrafficLegend, setDayGuideShowTrafficLegend] = useState(false);
  const dayGuideRouteOptionsRef = useRef<RouteOption[] | null>(null);
  const [dayGuidePath, setDayGuidePath] = useState<MapPathSegment[] | null>(null);
  const dayGuideRequestIdRef = useRef(0);

  // 모바일 편집 바텀시트 높이(%) — 핸들을 드래그해서 조절.
  // 하단 탭 네비게이션에 가려지는 부분은 시트를 위로 끌어올려서 볼 수 있게 한다(기본 65%, 최대 92%).
  // 핸들 자신이 드래그 도중 위치가 이동하므로(시트가 커지면 핸들도 같이 올라감), setPointerCapture 에
  // 의존하지 않고 window 에 직접 리스너를 붙여서 손가락이 핸들 밖으로 벗어나도 계속 추적한다.
  const [mobileSheetHeight, setMobileSheetHeight] = useState(65);
  const sheetDragRef = useRef<{ startY: number; startHeight: number } | null>(null);
  const handleSheetDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    // 브라우저 기본 스크롤/패닝 제스처가 같이 발동해서 지도·페이지가 스크롤되는 걸 막는다.
    e.preventDefault();
    sheetDragRef.current = { startY: e.clientY, startHeight: mobileSheetHeight };

    const onMove = (moveEvent: PointerEvent) => {
      if (!sheetDragRef.current) return;
      moveEvent.preventDefault();
      const containerHeight = window.innerHeight - 64; // calc(100vh - 64px) 와 동일한 식
      const deltaPercent =
        ((sheetDragRef.current.startY - moveEvent.clientY) / containerHeight) * 100;
      setMobileSheetHeight(
        Math.min(92, Math.max(30, sheetDragRef.current.startHeight + deltaPercent))
      );
    };
    const onUp = () => {
      sheetDragRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // 모바일에선 바텀시트가 화면 하단 mobileSheetHeight%를 덮어서, 지도 초기 위치를 맞출 때
  // 그만큼을 가려진 영역으로 쳐줘야 경로가 시트 위(보이는 영역)에 들어온다. 데스크톱(md 이상)은
  // 시트가 옆 사이드바라 지도를 안 가리므로 0.
  const [mapBottomOverlayPx, setMapBottomOverlayPx] = useState(0);
  // 지도 확대/축소·위치를 초기 상태로 되돌리는 버튼용 — 값을 바꿀 때마다 fitPathKey 가 달라져서
  // (다른 조건이 그대로여도) 강제로 다시 fit 되게 한다.
  const [mapResetNonce, setMapResetNonce] = useState(0);
  // "장소 추가" 검색 중엔 fitPathKey를 비워 코스 경로 맞춤이 카메라를 가로채지 않게 하므로,
  // 그 상태에서 초기화 버튼은 KakaoMap의 resetViewTrigger(항상 초기 화면으로)로 대신 처리한다.
  const [searchMapResetTrigger, setSearchMapResetTrigger] = useState(0);
  // 지도 오른쪽 하단 "기능 목록" 드롭다운 — 지도 초기화/테마 색상 범례/내 위치.
  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  const mapMenuRef = useRef<HTMLDivElement>(null);
  // 예전엔 전체 화면을 덮는 배경 버튼으로 바깥 클릭을 감지했는데, 그 배경이 지도 위 마우스휠/
  // 터치 이벤트까지 가로채서 드롭다운이 열려 있는 동안 지도 확대/축소가 안 됐다. document 클릭을
  // 직접 듣고 메뉴 영역 바깥인지만 판정하면 지도 위에 아무 오버레이도 없어 확대/축소가 그대로 된다.
  useEffect(() => {
    if (!mapMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (mapMenuRef.current && !mapMenuRef.current.contains(e.target as Node)) {
        setMapMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [mapMenuOpen]);
  const [showThemeLegend, setShowThemeLegend] = useState(false);
  const [showZoomControl, setShowZoomControl] = useState(true);
  const {
    location: myLocation,
    status: myLocationStatus,
    errorReason: myLocationError,
    start: startMyLocation,
    reset: resetMyLocation,
    focusTrigger: focusMyLocationTrigger
  } = useMyLocation();
  // 지도 영역 자체의 높이를 재야 한다 — window.innerHeight 로 계산하면 헤더 등 지도 위쪽 UI
  // 만큼 실제 지도 컨테이너보다 커서, 시트가 차지하는 비율(%)을 곱했을 때 실제 시트 높이보다
  // 과대 추정된다(버튼을 시트 바로 위가 아니라 그보다 훨씬 위에 띄우는 원인이었음).
  const mapAreaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const updateOverlay = () => {
      const isMobile = window.innerWidth < 768; // Tailwind md 기준
      const containerHeight = mapAreaRef.current?.clientHeight ?? window.innerHeight;
      setMapBottomOverlayPx(isMobile ? Math.round(containerHeight * (mobileSheetHeight / 100)) : 0);
    };
    updateOverlay();
    window.addEventListener("resize", updateOverlay);
    return () => window.removeEventListener("resize", updateOverlay);
  }, [mobileSheetHeight]);

  const [editTitle, setEditTitle] = useState(baseCourseData.title);
  const [editIsPrivate, setEditIsPrivate] = useState(baseCourseData.isPrivate);
  const [editStartDate, setEditStartDate] = useState(baseCourseData.startDate ?? "");
  const [editEndDate, setEditEndDate] = useState(baseCourseData.endDate ?? "");
  const [editDays, setEditDays] = useState<EditDay[]>(baseCourseData.days);

  // editXxx 상태는 useState 초기값으로만 seed 되므로(첫 렌더 시점 값), DB fetch(dbCourse)가
  // 비동기로 늦게 도착하면 반영이 안 된다. dbCourse 가 새로 도착할 때마다 편집값을 그걸로 맞춘다
  // (effect 대신 렌더 중에 "이전에 맞춘 원본"과 비교해 한 번만 조정한다).
  const [editSeededFrom, setEditSeededFrom] = useState<MyCourse | null>(null);
  if (dbCourse && dbCourse !== editSeededFrom) {
    setEditSeededFrom(dbCourse);
    setEditTitle(dbCourse.title);
    setEditIsPrivate(dbCourse.isPrivate);
    setEditStartDate(dbCourse.startDate ?? "");
    setEditEndDate(dbCourse.endDate ?? "");
    setEditDays(dbCourse.days);
  }

  // tb_course_like 즐겨찾기 — 로그인한 사용자가 이 코스를 이미 찜했는지 여부.
  // 어떤 코스·사용자 조합에 대한 값인지 함께 들고 있다 — 코스/로그인이 바뀌면 자동으로 false.
  const favoriteKey = !isNew && user && !Number.isNaN(numId) ? `${numId}|${user.id}` : null;
  const [favoriteState, setFavoriteState] = useState<{ key: string; value: boolean } | null>(null);
  const favorited =
    favoriteKey != null && favoriteState?.key === favoriteKey && favoriteState.value;
  const setFavorited = (value: boolean) => {
    if (favoriteKey) setFavoriteState({ key: favoriteKey, value });
  };
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  // 즐겨찾기를 켤 때마다 올려 하트 아이콘을 다시 마운트 — 살짝 튀는 모션을 한 번 재생한다.
  const [favoritePop, setFavoritePop] = useState(0);
  const [favoriteNotice, setFavoriteNotice] = useState("");

  useEffect(() => {
    if (myLocationStatus !== "error") return;
    const message =
      myLocationError === "denied" ? "위치 접근 권한이 꺼져 있어요" : "내 위치를 확인하지 못했어요";
    // 안내 문구는 타이머 콜백에서 띄운다(effect 본문에서 바로 setState 하지 않도록).
    const show = window.setTimeout(() => setFavoriteNotice(message), 0);
    // 숨김 타이머는 정리하지 않는다 — 이미 뜬 안내가 화면에 남아버리지 않게.
    window.setTimeout(() => setFavoriteNotice(""), 2000);
    return () => window.clearTimeout(show);
  }, [myLocationStatus, myLocationError]);

  const userIdForFavorite = user?.id;
  useEffect(() => {
    if (!favoriteKey || !userIdForFavorite) return;
    let active = true;
    (async () => {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();
      const { data } = await supabase
        .from("tb_course_like")
        .select("like_id")
        .eq("course_id", numId)
        .eq("user_id", userIdForFavorite)
        .maybeSingle();
      if (active) setFavoriteState({ key: favoriteKey, value: !!data });
    })();
    return () => {
      active = false;
    };
  }, [favoriteKey, numId, userIdForFavorite]);

  const handleToggleFavorite = async () => {
    if (isNew || Number.isNaN(numId)) return;
    if (!user) {
      setFavoriteNotice("로그인 후 이용 가능합니다");
      setTimeout(() => setFavoriteNotice(""), 2000);
      return;
    }
    if (favoriteBusy) return;
    setFavoriteBusy(true);
    // 낙관적 반영 — 누르는 즉시 하트·숫자를 바꾸고, 실패하면 되돌린 뒤 안내한다.
    const wasFavorited = favorited;
    setFavorited(!wasFavorited);
    setLikeCount((c) => (wasFavorited ? Math.max(0, c - 1) : c + 1));
    if (!wasFavorited) setFavoritePop((n) => n + 1);
    haptic("tap");
    try {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();
      if (wasFavorited) {
        const { error } = await supabase
          .from("tb_course_like")
          .delete()
          .eq("course_id", numId)
          .eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("tb_course_like").insert({
          course_id: numId,
          user_id: user.id,
          registtime: new Date().toISOString()
        });
        if (error) throw error;
      }
    } catch (e) {
      setFavorited(wasFavorited);
      setLikeCount((c) => (wasFavorited ? c + 1 : Math.max(0, c - 1)));
      haptic("error");
      setFavoriteNotice(
        `즐겨찾기를 바꾸지 못했어요${e instanceof Error && e.message ? ` (${e.message})` : ""}`
      );
      setTimeout(() => setFavoriteNotice(""), 2500);
    } finally {
      setFavoriteBusy(false);
    }
  };

  // 카카오톡 공유 — 현재 코스 상세 화면 링크를 카카오톡 피드로 공유한다.
  const [sharing, setSharing] = useState(false);
  const handleShareKakao = async () => {
    if (isNew || Number.isNaN(numId) || sharing) return;
    setSharing(true);
    try {
      const url = `${window.location.origin}/course/${numId}`;
      await shareToKakaoTalk({
        title: courseData.title,
        description:
          courseBadges.length > 0
            ? courseBadges.map((b) => `#${b.label}`).join(" ")
            : "다대유에서 만든 무장애 여행 코스",
        imageUrl: `${window.location.origin}/daiyu-profile.png`,
        url
      });
    } catch (e) {
      setFavoriteNotice(e instanceof Error ? e.message : String(e));
      setTimeout(() => setFavoriteNotice(""), 2500);
    } finally {
      setSharing(false);
    }
  };

  // "내 코스에 추가" — 이 코스(장소·일정 그대로)를 내 소유의 새 코스로 복사한다.
  // 같은 코스를 여러 번 추가하는 것도 허용한다 — 클릭할 때마다 새 코스로 복사된다.
  const [addingCourse, setAddingCourse] = useState(false);
  const handleAddToMyCourse = async () => {
    if (!(await requireLoginOrRedirect(user, router, `/course/${id}`))) return;
    if (!user || !dbCourse || addingCourse) return;
    setAddingCourse(true);
    try {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();

      const { data: course, error: courseErr } = await supabase
        .from("tb_course")
        .insert({
          course_nm: dbCourse.title,
          open_yn: "N", // 복사본은 기본적으로 비공개(내 코스)로 시작
          startdate: dbCourse.startDate || null,
          enddate: dbCourse.endDate || null,
          register: user.id
        })
        .select("course_id")
        .single();
      if (courseErr) throw courseErr;

      const detailRows = dbCourse.days.flatMap((d) =>
        d.places
          .filter((p) => p.placeId != null)
          .map((p) => ({
            course_id: course.course_id,
            day: d.day,
            place_id: p.placeId as number,
            starthour: p.startHour,
            endhour: p.endHour
          }))
      );
      if (detailRows.length > 0) {
        const { error: detailErr } = await supabase.from("tb_course_detail").insert(detailRows);
        if (detailErr) {
          // 장소 복사가 실패하면 빈 코스가 남지 않게 지운다(소프트 삭제).
          await supabase
            .from("tb_course")
            .update({ delete_yn: "Y", deletetime: new Date().toISOString(), deleter: user.id })
            .eq("course_id", course.course_id);
          throw detailErr;
        }
      }

      setFavoriteNotice(
        dbCourse.startDate
          ? `내 코스에 추가했어요 (${formatDotDate(dbCourse.startDate)}${dbCourse.endDate && dbCourse.endDate !== dbCourse.startDate ? ` ~ ${formatDotDate(dbCourse.endDate)}` : ""})`
          : "내 코스에 추가했어요"
      );
      haptic("success");
      setTimeout(() => setFavoriteNotice(""), 2000);
    } catch (e) {
      const message =
        e instanceof Error
          ? e.message
          : typeof e === "object" && e !== null && "message" in e
            ? String((e as { message: unknown }).message)
            : String(e);
      setFavoriteNotice(message);
      setTimeout(() => setFavoriteNotice(""), 2500);
    } finally {
      setAddingCourse(false);
    }
  };

  const [showErrors, setShowErrors] = useState(false); // 저장 시 필수값 검증 표시
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // ── 장소 추가: 지도 화면과 공용인 PlaceSearchSidebar 로 검색/상세 → "코스에 추가" ──
  const [placeSearchOpen, setPlaceSearchOpen] = useState(false);
  const placeFilters = useFilters();
  const ps = usePlaceSearch({
    accessibility: placeFilters.filters.accessibility,
    gu: placeFilters.filters.gu,
    dong: placeFilters.filters.dong,
    favoritesOnly: placeFilters.filters.favoritesOnly,
    headcount: placeFilters.filters.headcount,
    dateFrom: placeFilters.filters.dateFrom,
    dateTo: placeFilters.filters.dateTo,
    themes: placeFilters.filters.themes,
    minRating: placeFilters.filters.minRating
  });
  // 필터/검색을 아무것도 안 켰을 때만 핫플레이스를 기본으로 보여준다.
  // 필터를 켰는데 결과가 0개면(searchPlaces=[]) 그대로 빈 목록으로 둬서 "결과 없음"이 보이게 한다.
  const psDisplayPlaces = ps.hasActiveFilter ? ps.searchPlaces : ps.topRatedPlaces;
  // 상세의 "내 코스에 추가" → 현재 활성 Day 에 장소 추가 후 폼으로 복귀
  const addPlaceFromSearch = () => {
    const sp = ps.searchDetail;
    // 카카오 검색 결과는 tb_place에 없어 place_id가 없으므로 코스에 저장할 수 없다
    // (버튼 자체를 숨기지만, 방어적으로 한 번 더 막는다).
    if (!sp || sp.source === "kakao") return;
    // sp.id 는 contentid 다. tb_course_detail.place_id 는 tb_place.place_id(내부 PK)를 참조하므로
    // 반드시 sp.placeId(카카오 출처는 없음)를 써야 한다 — contentid 를 넣으면 FK 위반으로 insert 가 실패한다.
    setEditDays((days) =>
      days.map((d) => {
        if (d.day !== activeDay) return d;
        // 기본 시작시각: 첫 장소는 9시, 이후는 바로 앞 장소의 종료시각. 종료시각은 시작+1시간.
        // 자정을 넘기면 종료가 시작보다 빨라지므로 22시 시작(23시 종료)까지로 맞춘다.
        const prev = d.places[d.places.length - 1];
        const { startHour, endHour } = defaultSlotAfter(prev?.endHour);
        return {
          ...d,
          places: [
            ...d.places,
            {
              id: Date.now(),
              name: sp.name,
              startHour,
              endHour,
              placeId: sp.placeId,
              lat: sp.lat,
              lng: sp.lng,
              // sp.id 는 DB 출처일 때만 contentid 다(관리자 등록 장소는 "a" 접두 문자열) — /api/tourism/detail 조회용.
              contentId: sp.source === "db" ? sp.id : undefined,
              // 지금 상세 패널에 열려있는 장소의 테마 코드 — 노드/순서아이콘 색이 바로 반영되게.
              categoryCode: ps.tourismDetail?.categoryCode ?? null
            }
          ]
        };
      })
    );
    ps.setSearchDetailId(null);
    setPlaceSearchOpen(false);
  };

  const courseData = isEditing
    ? { ...baseCourseData, title: editTitle, days: editDays }
    : baseCourseData;

  const currentPlaces = courseData.days[activeDay - 1]?.places ?? [];

  const dayGuideStops = currentPlaces
    .filter(
      (p) => p.lat != null && p.lng != null && Number.isFinite(p.lat) && Number.isFinite(p.lng)
    )
    .map((p) => ({ lat: p.lat as number, lng: p.lng as number, name: p.name }));

  // 장소 사이 구간(같은 Day, 좌표 있는 연속 장소) — 대중교통 길찾기 링크용.
  const currentLegs = buildCourseLegs(currentPlaces);

  // 코스 요약(판단 우선) — 전체 Day 의 장소 수·직선거리·이동/화장실 확인 수. 보기 화면에서만 쓴다.
  const detailAccessFor = useStopAccess(
    isEditing ? [] : courseData.days.flatMap((d) => d.places.map((p) => p.contentId))
  );
  const courseSummary = summarizeCourse(
    courseData.days.map((d) => ({
      day: d.day,
      places: d.places.map((p) => ({
        name: p.name,
        lat: p.lat,
        lng: p.lng,
        access: detailAccessFor(p.contentId)
      }))
    }))
  );

  // 카카오맵 안내 시작 — 음성 읽어주기 중이면 모바일에서 버튼 이름 읽기가 끝난 뒤 넘어간다
  // (모바일은 같은 탭에서 카카오맵 앱/페이지로 이동해 읽기가 중간에 끊겼다). 데스크톱은 새 창이라
  // 기다리면 팝업 차단에 걸리므로 바로 연다.
  const [kakaoLaunching, setKakaoLaunching] = useState(false);
  const launchKakaoRoute = async (mode: RouteMode) => {
    if (dayGuideStops.length < 2 || kakaoLaunching) return;
    if (readAloud && isMobileUserAgent()) {
      setKakaoLaunching(true);
      try {
        await waitForSpeechToFinish();
      } finally {
        setKakaoLaunching(false);
      }
    }
    openKakaoMapRoute(dayGuideStops, mode);
  };

  const clearDayGuide = () => {
    dayGuideRequestIdRef.current += 1;
    setDayGuideMode(null);
    setDayGuideLoading(false);
    setDayGuideError(null);
    setDayGuideDistanceM(null);
    setDayGuideDurationSec(null);
    setDayGuideTollFare(null);
    dayGuideRouteOptionsRef.current = null;
    setDayGuideRouteOptions(null);
    setDayGuideSelectedRouteId("0");
    setDayGuideShowTrafficLegend(false);
    setDayGuidePath(null);
    setDayGuidePickerOpen(false);
  };

  const handleDayGuideSelectRoute = (id: string) => {
    const options = dayGuideRouteOptionsRef.current;
    if (!options) return;
    const opt = options.find((r) => r.id === id);
    if (!opt) return;
    setDayGuideSelectedRouteId(id);
    setDayGuidePath([
      buildRoutePathFromOption(
        opt,
        dayGuideMode ?? "car",
        DAY_LINE_COLORS[(activeDay - 1) % DAY_LINE_COLORS.length]
      )
    ]);
    setDayGuideDistanceM(opt.distanceM);
    setDayGuideDurationSec(opt.durationSec);
    setDayGuideTollFare(opt.tollFare);
    setDayGuideShowTrafficLegend(
      dayGuideMode === "car" && !opt.fallback && Boolean(opt.trafficChunks?.length)
    );
  };

  const applyDayGuideResult = (
    result: Awaited<ReturnType<typeof fetchDirectionsForStops>>,
    mode: RouteMode
  ) => {
    const options = result.routes?.length ? result.routes : [pickRouteOption(result)];
    const multi = options.length > 1 ? options : null;
    dayGuideRouteOptionsRef.current = multi;
    setDayGuideRouteOptions(multi);
    const primary = pickRouteOption(result, "0");
    setDayGuideSelectedRouteId(primary.id);
    setDayGuidePath([
      buildRoutePathFromOption(
        primary,
        mode,
        DAY_LINE_COLORS[(activeDay - 1) % DAY_LINE_COLORS.length]
      )
    ]);
    setDayGuideDistanceM(primary.distanceM);
    setDayGuideDurationSec(primary.durationSec);
    setDayGuideTollFare(primary.tollFare);
    setDayGuideShowTrafficLegend(
      mode === "car" && !result.fallback && Boolean(primary.trafficChunks?.length)
    );
    setDayGuideError(
      result.fallback ? "대략 경로예요. 정확한 안내는 카카오맵에서 시작하세요." : null
    );
  };

  const startDayGuide = async (mode: RouteMode) => {
    setDayGuidePickerOpen(false);
    setDayGuideMode(mode);
    setDayGuideLoading(true);
    setDayGuideError(null);
    setDayGuideDistanceM(null);
    setDayGuideDurationSec(null);
    setDayGuideTollFare(null);
    dayGuideRouteOptionsRef.current = null;
    setDayGuideRouteOptions(null);
    setDayGuideSelectedRouteId("0");
    setDayGuideShowTrafficLegend(false);
    const requestId = ++dayGuideRequestIdRef.current;

    if (dayGuideStops.length < 2) {
      setDayGuideLoading(false);
      setDayGuidePath(null);
      setDayGuideError("이 Day에 좌표가 있는 장소가 2곳 이상 있어야 안내할 수 있어요.");
      return;
    }

    try {
      const result = await fetchDirectionsForStops(dayGuideStops, mode);
      if (requestId !== dayGuideRequestIdRef.current) return;
      applyDayGuideResult(result, mode);
    } catch (e) {
      if (requestId !== dayGuideRequestIdRef.current) return;
      dayGuideRouteOptionsRef.current = null;
      setDayGuideRouteOptions(null);
      setDayGuideSelectedRouteId("0");
      setDayGuideShowTrafficLegend(false);
      setDayGuideTollFare(null);
      setDayGuidePath([
        {
          points: dayGuideStops,
          color: DAY_LINE_COLORS[(activeDay - 1) % DAY_LINE_COLORS.length],
          dashed: true
        }
      ]);
      setDayGuideError(
        e instanceof Error
          ? `${e.message} 카카오맵으로 안내할 수 있어요.`
          : "경로 미리보기에 실패했어요. 카카오맵으로 안내할 수 있어요."
      );
    } finally {
      if (requestId === dayGuideRequestIdRef.current) {
        setDayGuideLoading(false);
      }
    }
  };

  // Day 탭이 바뀌면 안내 중일 때 해당 Day로 다시 계산
  useEffect(() => {
    if (!dayGuideMode || isEditing) return;
    const mode = dayGuideMode;
    const timer = window.setTimeout(() => {
      void startDayGuide(mode);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDay]);

  // KakaoMap 마커·경로선 — 특정 Day 만이 아니라 "모든 일정"을 Day 순서 → 각 Day 내 장소 순서로
  // 이어서 한 번에 보여준다(Day1 마지막 장소 → Day2 첫 장소 순으로 연결).
  // 좌표(p.lat/lng)가 있는 항목(장소 검색으로 추가된 실제 장소)만 지도에 표시한다.
  // 색은 "지금 보고 있는 Day"에만 쓴다 — 그 Day 노드는 테마색 + 원래 크기, 경로선은 원래 초록.
  // 다른 Day는 노드·선 전부 회색 + 노드 크기도 살짝 작게 줄여서 덜 눈에 띄게 한다.
  type MarkerSource = {
    kind: "real";
    item: CoursePlace;
    markerId: string;
    lat: number;
    lng: number;
    color: string;
    day: number;
    orderInDay: number;
    isActiveDay: boolean;
  };

  const INACTIVE_DAY_COLOR = "#9ca3af";
  const ACTIVE_DAY_LINE_COLOR = "#16a34a";

  const markerSources: MarkerSource[] = [];
  const sortedDays = [...courseData.days].sort((a, b) => a.day - b.day);
  sortedDays.forEach((d) => {
    const isActiveDay = d.day === activeDay;
    let orderInDay = 0;
    for (const p of d.places) {
      if (p.lat == null || p.lng == null) continue;
      orderInDay += 1;
      markerSources.push({
        markerId: `real:${d.day}:${p.id}`,
        lat: p.lat,
        lng: p.lng,
        color: isActiveDay ? getCategoryColor(p.categoryCode) : INACTIVE_DAY_COLOR,
        kind: "real",
        item: p,
        day: d.day,
        orderInDay,
        isActiveDay
      });
    }
  });

  // 지금 보는 Day의 마커는 장소 테마별 색 + 원래 크기, 다른 Day는 회색 + 살짝 작게.
  // 방문 순서 번호는 두 경우 다 표시한다.
  const mapMarkers: MapMarker[] = markerSources.map((m) => ({
    id: m.markerId,
    lat: m.lat,
    lng: m.lng,
    color: m.color,
    label: String(m.orderInDay),
    size: m.isActiveDay ? "md" : "sm",
    // 회색(다른 Day) 노드와 겹칠 때 색 있는(지금 보는 Day) 노드가 항상 위로 오게 한다.
    zIndex: m.isActiveDay ? 4 : 2
  }));

  // "장소 추가" 검색 패널이 열려 있을 때는 지도 화면과 똑같이 검색 결과 자체를 지도에 마커로
  // 보여준다(기존엔 검색 중엔 지도에 아무 표시도 없이 기존 코스 마커만 그대로였음).
  const searchResultMarkers: MapMarker[] = psDisplayPlaces.map((sp) => {
    if (sp.source === "kakao") {
      return {
        id: sp.id,
        lat: sp.lat,
        lng: sp.lng,
        color: "#FEE500",
        borderColor: "#2563EB",
        shape: "teardrop"
      };
    }
    return {
      id: sp.id,
      lat: sp.lat,
      lng: sp.lng,
      color: getCategoryColor(sp.categoryCode)
    };
  });

  // 경로선 — 지금 보는 Day만 원래 초록색 실선, 나머지 Day는 회색 실선으로 죽여둔다.
  // Day 가 바뀌는 경계(Day1 마지막 장소 → Day2 첫 장소)는 항상 옅은 회색 점선.
  // 어느 Day의 선을 클릭해도 그 Day로 전환되니, 회색 선을 눌러서 바로 확인할 수 있다.
  const coursePath: MapPathSegment[] = [];
  let prevDayLastPoint: { lat: number; lng: number } | null = null;
  for (const d of sortedDays) {
    const dayMarkers = markerSources.filter((m) => m.day === d.day);
    if (dayMarkers.length === 0) continue;
    const dayPoints = dayMarkers.map((m) => ({ lat: m.lat, lng: m.lng }));
    const isActiveDay = d.day === activeDay;

    if (prevDayLastPoint) {
      coursePath.push({
        points: [prevDayLastPoint, dayPoints[0]],
        color: "#d1d5db",
        dashed: true
      });
    }
    coursePath.push({
      points: dayPoints,
      color: isActiveDay ? ACTIVE_DAY_LINE_COLOR : INACTIVE_DAY_COLOR,
      label: `Day ${d.day}`,
      day: d.day,
      // 회색(다른 Day) 선과 겹칠 때 색 있는(지금 보는 Day) 선이 항상 위로 오게 한다.
      zIndex: isActiveDay ? 3 : 2
    });

    prevDayLastPoint = dayPoints[dayPoints.length - 1];
  }
  const selectedMarkerId = selectedSearchPlace
    ? (markerSources.find((m) => m.item.id === selectedSearchPlace.id)?.markerId ?? null)
    : null;

  // 지도에서 검색 추가 장소의 노드를 클릭하면(selectedSearchPlace) 상세를 새로 조회한다.
  useEffect(() => {
    if (!selectedContentId) return;
    let active = true;
    fetch(`/api/tourism/detail?contentId=${encodeURIComponent(selectedContentId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (active)
          setSelectedSearchDetailState({ contentId: selectedContentId, detail: data ?? null });
      })
      .catch(() => {
        if (active) setSelectedSearchDetailState({ contentId: selectedContentId, detail: null });
      });
    return () => {
      active = false;
    };
  }, [selectedContentId]);

  // 필수값: 코스 제목(course_nm). 공유 여부(open_yn)는 기본값이 있어 항상 채워지므로 검증 불필요.
  const titleMissing = editTitle.trim().length === 0;
  // 장소별 시간: 종료 시각은 시작 시각보다 늦어야 한다(DB 제약·RPC 검증과 같은 규칙).
  const scheduleIssues = findScheduleIssues(editDays);
  const scheduleIssueText = describeScheduleIssues(scheduleIssues);
  const periodInvalid = Boolean(editStartDate && editEndDate && editEndDate < editStartDate);

  // 저장하지 않은 편집이 있으면 새로고침·창 닫기 전에 브라우저 경고를 띄운다.
  const hasUnsavedEdit =
    isEditing &&
    (editTitle !== baseCourseData.title ||
      editIsPrivate !== baseCourseData.isPrivate ||
      editStartDate !== (baseCourseData.startDate ?? "") ||
      editEndDate !== (baseCourseData.endDate ?? "") ||
      JSON.stringify(editDays) !== JSON.stringify(baseCourseData.days));

  useEffect(() => {
    if (!hasUnsavedEdit) return;
    const warnBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [hasUnsavedEdit]);

  const handleSave = async () => {
    // 필수값·시간 오류가 있으면 저장하지 않고 안내만 표시
    if (titleMissing || scheduleIssues.length > 0 || periodInvalid) {
      setShowErrors(true);
      if (scheduleIssues.length > 0) setActiveDay(scheduleIssues[0].day);
      return;
    }

    // tb_course RLS 정책이 register = auth.uid() 를 요구하므로 로그인 필요.
    if (!user) {
      setSaveError("로그인 후 저장할 수 있어요.");
      return;
    }

    // 기존 코스 편집 — tb_course update + tb_course_detail 전체 재구성을 RPC 하나로 묶어서
    // 원자적으로 처리한다(update_course_with_details, supabase/schema-course-update-atomic.sql).
    // 예전엔 update → delete → insert를 클라이언트에서 3번 나눠 호출해서, delete는 성공하고
    // insert가 실패하면(네트워크 오류 등) 기존 장소 일정이 통째로 사라진 채 에러만 떴다.
    if (!isNew) {
      setSaving(true);
      setSaveError("");
      try {
        const { createClient } = await import("@/utils/supabase/client");
        const supabase = createClient();

        const details = editDays.flatMap((d) =>
          d.places
            .filter((p) => p.placeId != null)
            .map((p) => ({
              day: d.day,
              place_id: p.placeId as number,
              starthour: p.startHour,
              endhour: p.endHour
            }))
        );

        const { error: rpcErr } = await supabase.rpc("update_course_with_details", {
          p_course_id: numId,
          p_course_nm: editTitle.trim(),
          p_open_yn: editIsPrivate ? "N" : "Y",
          p_startdate: editStartDate || null,
          p_enddate: editEndDate || null,
          p_updater: user.id,
          p_details: details
        });
        if (rpcErr) throw rpcErr;

        // DB 에서 다시 읽어와 detail_id 등 최신 상태로 갱신.
        let alive = true;
        await loadCourseFromDb(() => alive);
        alive = false;
        setIsEditing(false);
        setPlaceSearchOpen(false);
        haptic("success");
        setFavoriteNotice("코스를 저장했어요");
        setTimeout(() => setFavoriteNotice(""), 2000);
      } catch (e) {
        setSaveError(courseSaveErrorMessage(e));
      } finally {
        setSaving(false);
      }
      return;
    }

    // 새 코스 — tb_course / tb_course_detail 에 insert (클라이언트 직접)
    setSaving(true);
    setSaveError("");
    try {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();

      // 1) tb_course insert → course_id 반환
      const { data: course, error: courseErr } = await supabase
        .from("tb_course")
        .insert({
          course_nm: editTitle.trim(),
          open_yn: editIsPrivate ? "N" : "Y", // 공유 여부: 기본 N(공유 안 함)
          startdate: editStartDate || null,
          enddate: editEndDate || null,
          register: user.id // RLS: register = auth.uid() 이어야 insert 허용됨
        })
        .select("course_id")
        .single();
      if (courseErr) throw courseErr;

      // 2) tb_course_detail insert — 일정(day) + 장소(place_id). placeId 있는 장소만.
      const detailRows = editDays.flatMap((d) =>
        d.places
          .filter((p) => p.placeId != null)
          .map((p) => ({
            course_id: course.course_id,
            day: d.day,
            place_id: p.placeId as number,
            starthour: p.startHour,
            endhour: p.endHour
          }))
      );
      if (detailRows.length > 0) {
        const { error: detailErr } = await supabase.from("tb_course_detail").insert(detailRows);
        if (detailErr) {
          // 장소 저장이 실패하면 방금 만든 빈 코스가 "내 코스"에 남지 않게 지운다(소프트 삭제).
          await supabase
            .from("tb_course")
            .update({ delete_yn: "Y", deletetime: new Date().toISOString(), deleter: user.id })
            .eq("course_id", course.course_id);
          throw detailErr;
        }
      }

      haptic("success");
      setFavoriteNotice("코스를 저장했어요");
      router.push("/course?tab=my"); // 새로 만든 코스가 있는 "내 코스" 탭으로
    } catch (e) {
      // Supabase/Postgrest 에러는 Error 인스턴스가 아니라 {message,...} 객체라
      // String(e) 는 "[object Object]"가 된다. message 필드를 우선 꺼낸다.
      setSaveError(courseSaveErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  // 기간(시작일/종료일) 처리 ──────────────────────────────
  //  - 둘 다 비어 있을 때 한쪽을 고르면 다른 쪽도 같은 날로 채운다.
  //  - 한쪽을 지우면 둘 다 지운다(→ 일정 수동 모드로 복귀).
  const periodSet = Boolean(editStartDate && editEndDate);

  // 기간(양 끝 포함)으로 day 개수를 계산
  const dayCountFromPeriod = (start: string, end: string) => {
    const diff = Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 86_400_000);
    return diff >= 0 ? diff + 1 : 1;
  };

  // 기간에 맞춰 day 개수를 자동 구성(기존 day 의 장소는 최대한 보존)
  const applyPeriodDays = (start: string, end: string) => {
    const count = dayCountFromPeriod(start, end);
    setEditDays((prev) =>
      Array.from({ length: count }, (_, i) => ({ day: i + 1, places: prev[i]?.places ?? [] }))
    );
    setActiveDay((d) => Math.min(Math.max(d, 1), count));
  };

  // 기간 삭제 → 둘 다 비우고 일정도 Day 1 하나만 남긴다(수동 모드 + '일정 추가' 버튼 복귀).
  const clearPeriod = () => {
    setEditStartDate("");
    setEditEndDate("");
    setEditDays((prev) => [{ day: 1, places: prev[0]?.places ?? [] }]);
    setActiveDay(1);
  };

  // 기간이 줄면 뒤쪽 Day 의 장소가 함께 빠지므로, 장소가 있을 때만 먼저 물어본다.
  const confirmDropDays = (count: number) =>
    !editDays.slice(count).some((d) => d.places.length > 0) ||
    window.confirm(`기간을 바꾸면 Day ${count + 1}부터의 장소가 코스에서 빠져요. 계속할까요?`);

  const handleStartDateChange = (value: string) => {
    if (!value) {
      if (confirmDropDays(1)) clearPeriod();
      return;
    }
    const nextEnd = editEndDate || value; // 종료일이 비었으면 같은 날로 채움
    if (!confirmDropDays(dayCountFromPeriod(value, nextEnd))) return;
    setEditStartDate(value);
    setEditEndDate(nextEnd);
    applyPeriodDays(value, nextEnd);
  };

  const handleEndDateChange = (value: string) => {
    if (!value) {
      if (confirmDropDays(1)) clearPeriod();
      return;
    }
    const nextStart = editStartDate || value; // 시작일이 비었으면 같은 날로 채움
    if (!confirmDropDays(dayCountFromPeriod(nextStart, value))) return;
    setEditStartDate(nextStart);
    setEditEndDate(value);
    applyPeriodDays(nextStart, value);
  };

  // 편집 취소 — 저장 없이 닫힘(신규는 목록으로, 기존은 저장값으로 복원)
  const handleCancel = () => {
    if (!window.confirm("편집을 취소할까요? 저장하지 않은 변경 사항은 사라집니다.")) return;
    if (isNew) {
      router.push("/course?tab=my"); // "새 코스 만들기"는 "내 코스" 탭에서 진입하므로 그 탭으로 복귀
      return;
    }
    setIsEditing(false);
    setEditTitle(baseCourseData.title);
    setEditIsPrivate(baseCourseData.isPrivate);
    setEditStartDate(baseCourseData.startDate ?? "");
    setEditEndDate(baseCourseData.endDate ?? "");
    setEditDays(baseCourseData.days);
    setPlaceSearchOpen(false);
    setShowErrors(false);
  };

  // 모든 입력 항목을 새 코스 기본 상태로 초기화 — 저장 없이 즉시 적용
  const handleReset = () => {
    if (!window.confirm("모든 입력을 초기화할까요? 저장 없이 바로 적용됩니다.")) return;
    setEditTitle("");
    setEditIsPrivate(true); // 기본: 공유 안 함(open_yn N)
    setEditStartDate("");
    setEditEndDate("");
    setEditDays([{ day: 1, places: [] }]);
    setActiveDay(1);
    setPlaceSearchOpen(false);
    setShowErrors(false);
  };

  // 코스 삭제 — tb_course.delete_yn = 'Y' 로 소프트 삭제(목록 조회 시 .neq("delete_yn","Y") 로 걸러짐).
  const [deleting, setDeleting] = useState(false);
  const handleDeleteCourse = async () => {
    if (isNew || Number.isNaN(numId)) return;
    if (!user) return;
    if (!window.confirm("이 코스를 삭제할까요? 되돌릴 수 없습니다.")) return;
    setDeleting(true);
    setSaveError("");
    try {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();
      const { error } = await supabase
        .from("tb_course")
        .update({ delete_yn: "Y", deletetime: new Date().toISOString(), deleter: user.id })
        .eq("course_id", numId);
      if (error) throw error;
      router.push("/course?tab=my");
    } catch (e) {
      setSaveError(courseSaveErrorMessage(e));
      setDeleting(false);
    }
  };

  return (
    <div
      // 모바일은 하단 고정 네비게이션(MobileNav)이 이 영역 위에 겹쳐 그려지므로, 그만큼
      // (main의 원래 pb-24 여유와 동일한 6rem) 높이에서 더 빼야 시트 맨 아래 내용이 네비게이션에
      // 가려지지 않는다. 데스크톱은 네비게이션이 없어(md:hidden) 뺄 필요가 없다.
      className="bg-canvas relative -mx-4 -mt-3 -mb-24 flex h-[calc(100dvh-7.25rem-env(safe-area-inset-bottom))] overflow-hidden md:-mx-6 md:-mt-6 md:h-[calc(100dvh-4rem)]"
    >
      {/* ── LEFT SIDEBAR (desktop) / 모바일 바텀시트 — 보기·편집·검색·상세 모두 이 패널 하나로 관리한다 ── */}
      <aside
        className="bg-elevated shadow-sheet border-hairline-soft absolute inset-x-0 bottom-0 z-30 flex h-[var(--sheet-h)] shrink-0 flex-col overflow-hidden rounded-t-3xl md:static md:inset-auto md:z-auto md:flex md:h-auto md:w-[25rem] md:rounded-none md:border-r md:shadow-none"
        style={{ "--sheet-h": `${mobileSheetHeight}%` } as CSSProperties}
      >
        {/* 모바일 바텀시트 핸들 — 드래그해서 시트 높이 조절(하단 네비게이션에 가려진 부분을 끌어올려서 볼 수 있음) */}
        <div
          className="flex shrink-0 touch-none justify-center pt-2.5 pb-1.5 md:hidden"
          onPointerDown={handleSheetDragStart}
        >
          <span className="bg-hairline h-[5px] w-9 rounded-full" />
        </div>

        {placeSearchOpen ? (
          /* ── 장소 검색 (지도 화면과 공용 PlaceSearchSidebar) — 코스 편집 사이드바 자리에 그대로 교체 ── */
          <PlaceSearchSidebar
            keyword={ps.keyword}
            setKeyword={ps.setKeyword}
            onSearch={ps.handleSearch}
            isSearching={ps.isSearching}
            filters={placeFilters.filters}
            set={placeFilters.set}
            toggleList={placeFilters.toggleList}
            guOptions={ps.areaCodes.map((a) => a.name)}
            dongOptions={ps.dongOptions}
            activeCount={placeFilters.activeCount}
            onResetFilters={placeFilters.reset}
            defaultFilterOpen
            places={psDisplayPlaces}
            searchCount={ps.searchPlaces.length}
            hasActiveFilter={ps.hasActiveFilter}
            isLoadingTopRated={ps.isLoadingTopRated}
            onSelectPlace={ps.setSearchDetailId}
            searchPage={ps.searchPage}
            searchTotal={ps.searchTotal}
            onSearchPageChange={ps.setSearchPage}
            searchDetail={ps.searchDetail}
            tourismDetail={ps.tourismDetail}
            isLoadingDetail={ps.isLoadingDetail}
            onBackFromDetail={() => ps.setSearchDetailId(null)}
            onLikeChange={ps.refreshLiked}
            detailAction={addPlaceFromSearch}
            onBack={() => setPlaceSearchOpen(false)}
          />
        ) : selectedSearchPlace ? (
          /* ── 코스 장소 상세(목록·마커). 보기 모드 경로안내는 이 지도에서 연다. 편집 중에는 끄고, 뒤로가면 코스 패널. ── */
          <TourismDetailPanel
            sp={
              {
                // TourismDetailPanel 은 sp.id 를 contentid 로 취급해 리뷰 등을 조회하므로
                // placeId(내부 PK)가 아니라 contentId 를 넣어야 한다.
                id: String(selectedSearchPlace.contentId ?? ""),
                name: selectedSearchPlace.name,
                lat: selectedSearchPlace.lat ?? 0,
                lng: selectedSearchPlace.lng ?? 0,
                image: "",
                source: "db"
              } satisfies SearchPlace
            }
            detail={selectedSearchDetail}
            isLoading={selectedSearchDetailLoading}
            onBack={() => {
              handleDismissRoute();
              setSelectedSearchPlace(null);
            }}
            onBeginRoute={!isEditing && coursePlaceDestination ? handleBeginRoute : undefined}
            onStartRoute={(mode) => {
              void handleStartRoute(mode, coursePlaceDestination);
            }}
            routeOrigin={routeOrigin}
            routeOriginPhase={routeOriginPhase}
            onPickOrigin={handlePickOrigin}
            onChangeOrigin={handleChangeOrigin}
            onDismissRoute={handleDismissRoute}
            routeGuide={routeGuide}
          />
        ) : isEditing ? (
          /* ── 편집 패널 — 회색 바탕 위 그룹 카드 + 하단 고정 저장 바 ── */
          <>
            {/* Edit header — 뒤로가기는 하단 "취소" 버튼과 같은 handleCancel(저장 안 한 변경 확인 포함). */}
            <div className="flex shrink-0 items-center gap-1 px-2 pb-2">
              <button
                onClick={handleCancel}
                className="text-ink hover:bg-surface pressable focus-visible:ring-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
                aria-label="뒤로가기"
              >
                <ArrowLeft className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
              </button>
              <h2 className="text-ink text-heading flex-1 truncate">
                {isNew ? "코스 추가" : "코스 편집"}
              </h2>
              <button
                type="button"
                onClick={handleReset}
                disabled={saving}
                className="text-slate hover:bg-surface pressable focus-visible:ring-ring text-label flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                초기화
              </button>
            </div>

            <div className="bg-canvas flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3 md:px-4">
              {/* 기본 정보 — 제목 · 공유 여부 · 날짜 */}
              <section className="surface-group animate-rise p-5" aria-label="기본 정보">
                <label
                  htmlFor="course-edit-title"
                  className="text-slate text-label block font-semibold"
                >
                  코스 제목 <span className="text-red-600">*</span>
                </label>
                <input
                  id="course-edit-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value.slice(0, 50))}
                  maxLength={50}
                  placeholder="코스 제목을 입력해 주세요"
                  className={`text-ink text-subheading placeholder:text-stone mt-2 h-14 w-full rounded-2xl px-4 font-semibold focus:ring-2 focus:outline-none ${
                    showErrors && titleMissing
                      ? "bg-red-50 ring-2 ring-red-400 focus:ring-red-500"
                      : "bg-surface focus:ring-accent"
                  }`}
                />
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  {showErrors && titleMissing ? (
                    <p className="text-label text-red-600">코스 제목은 필수 항목이에요.</p>
                  ) : (
                    <span />
                  )}
                  <p className="text-steel text-caption tabular">{editTitle.length}/50</p>
                </div>

                <div className="border-hairline-soft mt-3 flex items-center justify-between gap-3 border-t pt-3">
                  <div className="min-w-0">
                    <p className="text-ink text-subheading">모두에게 공개</p>
                    <p className="text-steel text-label mt-0.5">
                      {editIsPrivate ? "나만 볼 수 있어요" : "공유 코스에 올라가요"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!editIsPrivate}
                    aria-label={`공유 여부, ${editIsPrivate ? "나만 보기" : "모두에게 공개"}`}
                    onClick={() => setEditIsPrivate((v) => !v)}
                    className="focus-visible:ring-ring flex h-11 w-14 shrink-0 items-center justify-end rounded-full focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <SwitchTrack checked={!editIsPrivate} />
                  </button>
                </div>

                <div className="border-hairline-soft mt-3 border-t pt-3">
                  <p className="text-slate text-label font-semibold">날짜</p>
                  <div className="mt-2 flex items-center gap-2">
                    <DateField
                      value={editStartDate}
                      max={editEndDate || undefined}
                      onChange={handleStartDateChange}
                      ariaLabel="시작일"
                      className="bg-surface text-body h-14 rounded-2xl border-transparent px-4"
                    />
                    <span className="text-steel shrink-0" aria-hidden="true">
                      –
                    </span>
                    <DateField
                      value={editEndDate}
                      min={editStartDate || undefined}
                      onChange={handleEndDateChange}
                      ariaLabel="종료일"
                      className="bg-surface text-body h-14 rounded-2xl border-transparent px-4"
                    />
                  </div>
                  {showErrors && periodInvalid && (
                    <p className="text-label mt-1.5 text-red-600" role="alert">
                      종료일이 시작일보다 빨라요. 날짜를 다시 골라 주세요.
                    </p>
                  )}
                </div>
              </section>

              {/* 일정 — Day 칩 + 그 Day 장소 목록 */}
              <section
                className="surface-group animate-rise p-5"
                style={{ "--stagger": 1 } as CSSProperties}
                aria-label="일정"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-ink text-heading">일정</h3>
                  {periodSet && (
                    <span className="text-steel text-caption tabular">
                      날짜에 맞춰 {editDays.length}일
                    </span>
                  )}
                </div>
                <div className="scroll-row -mx-5 mt-3 gap-2 px-5">
                  {editDays.map((d) => (
                    <div key={d.day} className="flex items-center">
                      <button
                        type="button"
                        aria-pressed={activeDay === d.day}
                        onClick={() => setActiveDay(d.day)}
                        className={`pressable focus-visible:ring-ring text-label flex min-h-11 items-center gap-1.5 font-bold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
                          !periodSet && editDays.length > 1
                            ? "rounded-l-full pr-2.5 pl-4"
                            : "rounded-full px-4"
                        } ${
                          activeDay === d.day
                            ? "bg-ink text-background"
                            : "bg-surface text-slate hover:bg-elevated-pressed"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full"
                          style={{
                            background: DAY_LINE_COLORS[(d.day - 1) % DAY_LINE_COLORS.length]
                          }}
                        />
                        Day {d.day}
                      </button>
                      {!periodSet && editDays.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Day ${d.day} 일정 삭제`}
                          onClick={() => {
                            const next = editDays
                              .filter((x) => x.day !== d.day)
                              .map((x, i) => ({ ...x, day: i + 1 }));
                            setEditDays(next);
                            setActiveDay(Math.min(activeDay, next.length));
                          }}
                          className={`flex min-h-11 w-9 items-center justify-center rounded-r-full transition-colors hover:text-red-600 ${
                            activeDay === d.day
                              ? "bg-ink text-background/70"
                              : "bg-surface text-steel"
                          }`}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                  {!periodSet && (
                    <button
                      type="button"
                      onClick={() => {
                        const newDay = editDays.length + 1;
                        setEditDays([...editDays, { day: newDay, places: [] }]);
                        setActiveDay(newDay);
                      }}
                      className="text-accent bg-accent-soft pressable focus-visible:ring-ring text-label flex min-h-11 items-center gap-1 rounded-full px-4 font-bold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
                    >
                      <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                      Day 추가
                    </button>
                  )}
                </div>

                {showErrors && scheduleIssueText && (
                  <p
                    className="text-label mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-red-600"
                    role="alert"
                  >
                    {scheduleIssueText}
                  </p>
                )}

                <ol className="divide-hairline-soft mt-3 divide-y">
                  {(editDays.find((d) => d.day === activeDay)?.places ?? []).map(
                    (place, idx, arr) => (
                      <li
                        key={`${place.id}-${idx}`}
                        className={`-mx-2 flex items-center gap-2 rounded-xl px-2 py-3 ${
                          showErrors && !isValidHourRange(place.startHour, place.endHour)
                            ? "bg-red-50"
                            : ""
                        }`}
                      >
                        {/* 순서 이동 */}
                        <div className="flex shrink-0 flex-col">
                          <button
                            disabled={idx === 0}
                            onClick={() =>
                              setEditDays(
                                editDays.map((d) => {
                                  if (d.day !== activeDay) return d;
                                  const ps = [...d.places];
                                  [ps[idx - 1], ps[idx]] = [ps[idx], ps[idx - 1]];
                                  return { ...d, places: ps };
                                })
                              )
                            }
                            type="button"
                            aria-label={`${place.name} 위로 이동`}
                            className="text-steel hover:bg-surface hover:text-ink focus-visible:ring-ring flex h-11 w-11 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-30 disabled:hover:bg-transparent"
                          >
                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            disabled={idx === arr.length - 1}
                            onClick={() =>
                              setEditDays(
                                editDays.map((d) => {
                                  if (d.day !== activeDay) return d;
                                  const ps = [...d.places];
                                  [ps[idx], ps[idx + 1]] = [ps[idx + 1], ps[idx]];
                                  return { ...d, places: ps };
                                })
                              )
                            }
                            type="button"
                            aria-label={`${place.name} 아래로 이동`}
                            className="text-steel hover:bg-surface hover:text-ink focus-visible:ring-ring flex h-11 w-11 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-30 disabled:hover:bg-transparent"
                          >
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        {/* 번호 */}
                        <div
                          className="text-label tabular text-fixed-white flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold"
                          style={{ background: getCategoryColor(place.categoryCode) }}
                          data-speakable
                          aria-label={`${koreanOrdinal(idx + 1)} 장소`}
                        >
                          {idx + 1}
                        </div>
                        {/* 이름 + 시작~종료 시각 */}
                        <div className="min-w-0 flex-1">
                          <p className="text-ink text-subheading truncate">{place.name}</p>
                          <div className="mt-1 flex items-center gap-1">
                            <Select
                              value={String(place.startHour)}
                              ariaLabel={`${place.name} 시작 시각`}
                              hideChevron
                              onChange={(v) =>
                                setEditDays(
                                  editDays.map((d) => {
                                    if (d.day !== activeDay) return d;
                                    // 시작을 종료와 같거나 늦게 바꾸면 종료를 1시간 뒤로 밀어 준다.
                                    const updated = d.places.map((p, i) =>
                                      i === idx ? { ...p, ...adjustSlotForStart(p, Number(v)) } : p
                                    );
                                    return { ...d, places: updated };
                                  })
                                )
                              }
                              className="bg-surface text-ink text-label tabular h-9 w-auto rounded-lg border-transparent px-2.5 font-semibold"
                              options={startHourOptions(place.startHour).map((h) => ({
                                value: String(h),
                                label: `${h}시`
                              }))}
                            />
                            <span className="text-steel text-caption" aria-hidden="true">
                              –
                            </span>
                            <Select
                              value={String(place.endHour)}
                              ariaLabel={`${place.name} 종료 시각`}
                              hideChevron
                              onChange={(v) =>
                                setEditDays(
                                  editDays.map((d) => {
                                    if (d.day !== activeDay) return d;
                                    const updated = d.places.map((p, i) =>
                                      i === idx ? { ...p, endHour: Number(v) } : p
                                    );
                                    return { ...d, places: updated };
                                  })
                                )
                              }
                              className={`text-label tabular h-9 w-auto rounded-lg px-2.5 font-semibold ${
                                isValidHourRange(place.startHour, place.endHour)
                                  ? "bg-surface text-ink border-transparent"
                                  : "border-red-400 bg-red-50 text-red-600"
                              }`}
                              // 시작 이후 시각만 고를 수 있다. 예전에 잘못 저장된 값은 목록 맨 앞에 남겨 보이게 한다.
                              options={endHourOptions(place.startHour, place.endHour).map((h) => ({
                                value: String(h),
                                label: `${h}시`
                              }))}
                            />
                          </div>
                          {!isValidHourRange(place.startHour, place.endHour) && (
                            <p className="text-caption mt-1 text-red-600">
                              종료 시각을 시작 시각보다 늦게 골라 주세요.
                            </p>
                          )}
                        </div>
                        {/* 빼기 */}
                        <button
                          type="button"
                          aria-label={`${place.name} 장소 빼기`}
                          onClick={() =>
                            setEditDays(
                              editDays.map((d) => {
                                if (d.day !== activeDay) return d;
                                return { ...d, places: d.places.filter((_, i) => i !== idx) };
                              })
                            )
                          }
                          className="text-steel focus-visible:ring-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <Trash2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                        </button>
                      </li>
                    )
                  )}
                </ol>
                {(editDays.find((d) => d.day === activeDay)?.places ?? []).length === 0 && (
                  <div className="flex flex-col items-center py-6 text-center">
                    <span className="bg-accent-soft text-accent-soft-foreground flex h-12 w-12 items-center justify-center rounded-full">
                      <MapPin className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <p className="text-ink text-subheading mt-3">Day {activeDay}에 장소가 없어요</p>
                    <p className="text-steel text-label mt-0.5">들를 곳을 순서대로 넣어 보세요</p>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPlaceSearchOpen(true)}
                  className="bg-surface text-ink hover:bg-elevated-pressed pressable focus-visible:ring-ring text-subheading mt-2 flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
                >
                  <Plus className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                  Day {activeDay}에 장소 추가
                </button>
              </section>
            </div>

            {/* 하단 고정 저장 바 — 위로 옅은 페이드, safe-area 포함 */}
            <div className="bg-elevated relative shrink-0 px-4 pt-3 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-1rem))] md:pb-4">
              <span
                aria-hidden="true"
                className="from-canvas pointer-events-none absolute inset-x-0 -top-6 h-6 bg-gradient-to-t to-transparent"
              />
              {saveError && (
                <p className="text-label mb-2 text-red-600" role="alert">
                  저장하지 못했어요. {saveError}
                </p>
              )}
              {showErrors && (titleMissing || scheduleIssueText || periodInvalid) && (
                <p className="text-label mb-2 text-red-600" role="alert">
                  {titleMissing
                    ? "코스 제목을 입력해야 저장할 수 있어요."
                    : periodInvalid
                      ? "종료일이 시작일보다 빨라요."
                      : scheduleIssueText}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={handleCancel}
                  disabled={saving}
                  className="bg-surface text-ink hover:bg-elevated-pressed pressable focus-visible:ring-ring text-subheading flex h-14 w-24 shrink-0 items-center justify-center rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
                >
                  취소
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable focus-visible:ring-ring text-subheading flex h-14 flex-1 items-center justify-center gap-1.5 rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
                >
                  <Check className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                  {saving ? "저장 중..." : "저장"}
                </button>
              </div>
            </div>
          </>
        ) : (
          /* ── 보기 패널 ── */
          <>
            {/* Header — 뒤로가기 · (내 코스면) 삭제 */}
            <div className="flex shrink-0 items-center justify-between px-2 pb-1">
              <button
                onClick={() => {
                  if (communityReturnPath) {
                    router.replace(communityReturnPath);
                    return;
                  }
                  const saved = readCourseListReturn();
                  router.push(saved ? `/course?tab=${saved.tab}` : "/course");
                }}
                aria-label="뒤로가기"
                className="text-ink hover:bg-surface pressable focus-visible:ring-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
              >
                <ArrowLeft className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
              </button>
              {isOwned && dbCourse && (
                <button
                  type="button"
                  onClick={handleDeleteCourse}
                  disabled={deleting}
                  aria-label="코스 삭제"
                  className="text-steel pressable focus-visible:ring-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
                >
                  <Trash2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* 보기 패널 본문 — 전체를 하나의 스크롤 영역으로 묶는다. */}
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              {/* 제목 블록 — 제목 · 등록자/날짜 · 별점/즐겨찾기/장소/기간 · 해시태그 · 행동 타일 */}
              <section className="px-5 pb-5">
                {isAiPreview && (
                  <span className="bg-navy-50 text-navy-700 text-caption mb-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold">
                    <Sparkles className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                    AI 추천
                  </span>
                )}
                {!isNew && dbCourseLoading && !dbCourse ? (
                  <h2 className="text-title" aria-busy="true">
                    <span className="sr-only">{courseData.title}</span>
                    <span className="skeleton block h-7 w-2/3" aria-hidden="true" />
                  </h2>
                ) : (
                  <h2 className="text-ink text-title line-clamp-3 break-keep">
                    {courseData.title}
                  </h2>
                )}

                {!isNew && courseAuthor && (
                  <p
                    className="text-steel text-label mt-1.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5"
                    data-speakable
                    aria-label={`등록자 ${formatCourseAuthorName(courseAuthor.nickname)}${courseAuthor.role === "admin" ? " 관리자" : ""}${!isAiPreview && spokenDate(courseAuthor.registDate) ? `, 등록일 ${spokenDate(courseAuthor.registDate)}` : ""}`}
                  >
                    <span className="text-slate font-semibold">
                      <CourseAuthorInline
                        authorType={courseAuthor.role}
                        author={courseAuthor.nickname}
                      />
                    </span>
                    {!isAiPreview && courseAuthor.registDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular whitespace-nowrap">
                          {courseAuthor.registDate} 등록
                        </span>
                      </>
                    )}
                    {!isAiPreview && courseAuthor.updateDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular whitespace-nowrap">
                          {courseAuthor.updateDate} 수정
                        </span>
                      </>
                    )}
                  </p>
                )}

                <div className="text-label tabular mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {!isNew && !isAiPreview && dbCourse && (
                    <>
                      {/* 별점(후기 게시판 course_rating 평균) · 즐겨찾기(tb_course_like 실집계) */}
                      <span
                        className="text-ink inline-flex items-center gap-1 font-semibold"
                        data-speakable
                        aria-label={
                          courseData.rating > 0
                            ? `별점 ${courseData.rating.toFixed(1)}점`
                            : "후기 별점 없음"
                        }
                      >
                        <Star
                          className={`h-4 w-4 ${courseData.rating > 0 ? "fill-amber-400 text-amber-400" : "text-stone"}`}
                          aria-hidden="true"
                        />
                        <span aria-hidden="true">
                          {courseData.rating > 0 ? (
                            courseData.rating.toFixed(1)
                          ) : (
                            <span className="text-steel font-medium">후기 없음</span>
                          )}
                        </span>
                      </span>
                      <span
                        className="text-ink inline-flex items-center gap-1 font-semibold"
                        data-speakable
                        aria-label={`즐겨찾기 ${likeCount}개`}
                      >
                        <Heart className="h-4 w-4 fill-red-500 text-red-500" aria-hidden="true" />
                        <span aria-hidden="true">{likeCount}</span>
                      </span>
                    </>
                  )}
                  {(isNew || isAiPreview || dbCourse) && (
                    <span
                      className="text-slate inline-flex items-center gap-1 font-medium"
                      data-speakable
                      aria-label={
                        courseData.startDate || courseData.endDate
                          ? `기간 ${formatCourseDateRange(courseData.startDate, courseData.endDate) ?? ""}, ${courseData.days.length}일`
                          : `기간 미정, ${courseData.days.length}일`
                      }
                    >
                      <CalendarDays className="text-steel h-4 w-4 shrink-0" aria-hidden="true" />
                      <span aria-hidden="true">
                        {formatCourseDateRange(courseData.startDate, courseData.endDate) ??
                          "날짜 미정"}
                        <span className="text-steel"> · {courseData.days.length}일</span>
                      </span>
                    </span>
                  )}
                  {dbCourse && !isAiPreview && (
                    <span
                      className={`text-caption inline-flex items-center rounded-md px-1.5 py-0.5 font-semibold ${
                        courseData.isPrivate
                          ? "bg-surface text-slate"
                          : "bg-accent-soft text-accent-soft-foreground"
                      }`}
                      data-speakable
                      aria-label={
                        courseData.isPrivate
                          ? "비공개 코스, 나만 볼 수 있어요"
                          : "공개 코스, 모두에게 공개돼요"
                      }
                    >
                      {courseData.isPrivate ? "비공개" : "공개"}
                    </span>
                  )}
                </div>

                {/* 해시태그 — 포함된 장소들의 대분류+접근성 종합 상위 3개 */}
                {courseBadges.length > 0 && (
                  <div
                    className="mt-3 flex flex-wrap gap-1.5"
                    data-speakable
                    aria-label={`해시태그 ${courseBadges.map((b) => b.label).join(", ")}`}
                  >
                    {courseBadges.map((b) => (
                      <span
                        key={b.label}
                        aria-hidden="true"
                        className="bg-surface text-slate text-caption rounded-full px-2.5 py-1 font-semibold"
                      >
                        #{b.label}
                      </span>
                    ))}
                  </div>
                )}

                {/* 행동 타일 — 같은 폭 아이콘 타일. 첫 타일(추가/편집)이 이 화면의 주 행동 */}
                {!((!isNew && dbCourseLoading) || (!isNew && !dbCourse)) && (
                  <div className="mt-4 grid auto-cols-fr grid-flow-col gap-2 [.font-scale-large_&]:grid-flow-row [.font-scale-large_&]:grid-cols-2">
                    {isOwned ? (
                      <button
                        type="button"
                        onClick={() => {
                          clearDayGuide();
                          setIsEditing(true);
                        }}
                        aria-label="코스 편집"
                        className={`${detailTileClass} bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed`}
                      >
                        <Pencil className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                        편집
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleAddToMyCourse}
                        disabled={addingCourse}
                        aria-label="내 코스에 추가"
                        className={`${detailTileClass} bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed`}
                      >
                        <Plus className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
                        {addingCourse ? "담는 중" : "코스 담기"}
                      </button>
                    )}
                    {!isAiPreview && (
                      <>
                        <button
                          type="button"
                          onClick={handleToggleFavorite}
                          disabled={favoriteBusy}
                          aria-label={favorited ? "즐겨찾기 해제" : "즐겨찾기 추가"}
                          aria-pressed={favorited}
                          className={`${detailTileClass} ${favorited ? "bg-red-50 text-red-600" : "bg-surface text-ink hover:bg-elevated-pressed"}`}
                        >
                          <Heart
                            key={favoritePop}
                            className={`h-6 w-6 ${favorited ? "fill-red-500 text-red-500" : ""} ${
                              favoritePop > 0 && favorited
                                ? "animate-in zoom-in-50 duration-300 ease-out motion-reduce:animate-none"
                                : ""
                            }`}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          즐겨찾기
                        </button>
                        <button
                          type="button"
                          onClick={handleShareKakao}
                          disabled={sharing}
                          aria-label="카카오톡으로 공유"
                          className={`${detailTileClass} bg-surface text-ink hover:bg-elevated-pressed`}
                        >
                          <Share2 className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                          공유
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDayGuidePickerOpen((v) => !v);
                      }}
                      className={`${detailTileClass} ${
                        dayGuidePickerOpen || dayGuideMode
                          ? "bg-accent-soft text-accent-soft-foreground"
                          : "bg-surface text-ink hover:bg-elevated-pressed"
                      }`}
                      aria-label={`Day ${activeDay} 코스 안내, 이동 수단 고르기`}
                      aria-expanded={dayGuidePickerOpen}
                    >
                      <Navigation className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                      안내
                    </button>
                  </div>
                )}
              </section>

              {!isNew && dbCourseLoading ? (
                <div
                  className="border-hairline-soft space-y-5 border-t-8 px-5 py-5"
                  aria-busy="true"
                  aria-label="코스 불러오는 중"
                >
                  <div className="flex gap-2">
                    <div className="skeleton h-11 w-24 rounded-full" />
                    <div className="skeleton h-11 w-24 rounded-full" />
                  </div>
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="skeleton h-8 w-8 shrink-0 rounded-full" />
                      <div className="skeleton h-14 w-14 shrink-0 rounded-xl" />
                      <div className="flex-1 space-y-2">
                        <div className="skeleton h-3 w-16" />
                        <div className="skeleton h-4 w-3/4" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : !isNew && !dbCourse ? (
                <CourseEmptyState
                  bare
                  visual="mascot"
                  message="코스를 열 수 없어요"
                  detail={dbCourseError || undefined}
                />
              ) : (
                <div className="border-canvas border-t-8">
                  {courseSummary.stopCount > 0 && (
                    <div className="pt-5">
                      <CourseSummaryCard summary={courseSummary} />
                    </div>
                  )}
                  {/* Day 선택 — 스크롤해도 위에 붙어 있는 칩 줄. 점 색은 지도 경로선 색과 같다. */}
                  <div
                    className="bg-elevated border-hairline-soft sticky top-0 z-10 border-b"
                    role="group"
                    aria-label="일정"
                  >
                    <div className="scroll-row gap-2 px-5 py-3">
                      {courseData.days.map((day) => {
                        const selected = activeDay === day.day;
                        return (
                          <button
                            key={day.day}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setActiveDay(day.day)}
                            className={`pressable focus-visible:ring-ring text-label flex min-h-11 items-center gap-1.5 rounded-full px-4 font-bold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
                              selected
                                ? "bg-ink text-background"
                                : "bg-surface text-slate hover:bg-elevated-pressed"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 rounded-full"
                              style={{
                                background: DAY_LINE_COLORS[(day.day - 1) % DAY_LINE_COLORS.length]
                              }}
                            />
                            Day {day.day}
                            <span
                              className={`tabular font-medium ${selected ? "opacity-70" : "text-steel"}`}
                            >
                              {day.places.length}곳
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 일정 타임라인 — 장소 사이마다 "다음 장소까지" 구간(직선거리 + 대중교통 길찾기)을 끼운다.
                      대중교통 경로 데이터는 다대유에 없으므로 노선·시간을 지어내지 않고 카카오맵으로 넘긴다. */}
                  <ol className="px-5 pt-4 pb-2">
                    {currentPlaces.map((place, index) => {
                      const leg = currentLegs.find((l) => l.fromIndex === index);
                      const isLast = index === currentPlaces.length - 1;
                      const hasCoords = place.lat != null && place.lng != null;
                      const placeAccess = detailAccessFor(place.contentId);
                      const thumb =
                        place.image ??
                        (place.placeId != null
                          ? normalizeCourseImage(placeThumbCache.get(place.placeId)?.firstimage)
                          : null);
                      return (
                        <li
                          key={place.id}
                          className="animate-rise flex gap-3"
                          style={{ "--stagger": Math.min(index, 8) } as CSSProperties}
                        >
                          {/* 번호 + 연결선 */}
                          <div
                            className="flex w-8 shrink-0 flex-col items-center"
                            aria-hidden="true"
                          >
                            <span
                              className="text-label tabular ring-elevated text-fixed-white mt-4 flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold ring-4"
                              style={{ background: getCategoryColor(place.categoryCode) }}
                            >
                              {index + 1}
                            </span>
                            {!isLast && (
                              <span
                                className={`my-1 w-0 flex-1 border-l-2 ${leg ? "border-hairline border-dashed" : "border-hairline"}`}
                              />
                            )}
                          </div>
                          <div className={`min-w-0 flex-1 ${isLast ? "pb-2" : "pb-3"}`}>
                            <button
                              type="button"
                              className="pressable-row hover:bg-surface focus-visible:ring-ring -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2 text-left focus-visible:ring-2 focus-visible:outline-none aria-disabled:cursor-default aria-disabled:hover:bg-transparent"
                              // disabled 대신 aria-disabled — 좌표가 없어도 호버·포커스 읽기는 되게 둔다.
                              aria-disabled={!hasCoords}
                              aria-label={`${koreanOrdinal(index + 1)} 장소 ${place.name}, ${place.startHour}시부터 ${place.endHour}시까지${placeAccess ? `, ${stopAccessibilitySpokenLabel(placeAccess)}` : placeAccess === null ? ", 접근성 미확인" : ""}${hasCoords ? ", 눌러서 상세 보기" : ""}`}
                              onClick={() => {
                                if (hasCoords) setSelectedSearchPlace(place);
                              }}
                            >
                              {thumb && (
                                <span
                                  className="bg-surface relative block h-14 w-14 shrink-0 overflow-hidden rounded-xl"
                                  aria-hidden="true"
                                >
                                  <CoursePlaceImage src={thumb} sizes="3.5rem" />
                                </span>
                              )}
                              <span className="min-w-0 flex-1" aria-hidden="true">
                                <span className="text-steel text-caption tabular block font-semibold">
                                  {place.startHour}시 – {place.endHour}시
                                </span>
                                <span className="text-ink text-subheading mt-0.5 line-clamp-2 block break-keep">
                                  {place.name}
                                </span>
                                <StopVerdictBadge access={placeAccess} />
                              </span>
                              {hasCoords && (
                                <ChevronRight
                                  className="text-stone h-5 w-5 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                            {leg && (
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 pl-1">
                                <span className="text-steel text-caption tabular inline-flex items-center gap-1 whitespace-nowrap">
                                  <Route className="h-4 w-4" aria-hidden="true" />
                                  <span className="sr-only">다음 장소까지</span>
                                  직선 {formatStraightDistance(leg.straightDistanceM)}
                                </span>
                                <a
                                  href={buildKakaoTransitWebUrl(leg)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={transitLegSpokenLabel(leg)}
                                  className="bg-surface text-ink hover:bg-elevated-pressed pressable focus-visible:ring-ring text-label ml-auto inline-flex min-h-11 items-center gap-1 rounded-full px-3.5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none md:min-h-9"
                                >
                                  <Bus
                                    className="text-navy-500 h-4 w-4"
                                    strokeWidth={2.25}
                                    aria-hidden="true"
                                  />
                                  대중교통 길찾기
                                </a>
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  {currentPlaces.length === 0 && (
                    <CourseEmptyState
                      bare
                      visual="footprints"
                      message="이 Day엔 등록된 장소가 없어요"
                    />
                  )}
                  {currentLegs.length > 0 && (
                    <p className="bg-surface text-slate text-caption mx-5 mb-5 flex gap-2.5 rounded-2xl p-3.5 break-keep">
                      <SymbolIcon name="bus" size={24} className="mt-px" />
                      <span>
                        대중교통은 카카오맵 길찾기로 열려요. 저상버스·역 엘리베이터는 경로에서 꼭
                        확인하고, 휠체어 이용 시 대전 교통약자 이동지원센터(특별교통수단)도 고려해
                        보세요.
                      </span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 안내 — 수단 고르기 / 경로 요약 + 카카오맵 시작. 필요할 때만 하단에 붙는다. */}
            {!((!isNew && dbCourseLoading) || (!isNew && !dbCourse)) &&
              (dayGuidePickerOpen || dayGuideMode) && (
                <div className="bg-elevated relative shrink-0 space-y-3 px-5 pt-4 pb-[max(1rem,calc(env(safe-area-inset-bottom)-1rem))] shadow-[0_-8px_24px_rgb(0_0_0/0.06)] md:pb-4">
                  {dayGuidePickerOpen ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-ink text-subheading">Day {activeDay} 안내 · 이동 수단</p>
                        <button
                          type="button"
                          onClick={() => setDayGuidePickerOpen(false)}
                          className="text-steel hover:bg-surface -mr-2 flex h-11 w-11 items-center justify-center rounded-full"
                          aria-label="이동 수단 고르기 닫기"
                        >
                          <X className="h-5 w-5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => void startDayGuide("walk")}
                          className="bg-surface text-ink hover:bg-elevated-pressed pressable focus-visible:ring-ring text-subheading flex h-14 items-center justify-center gap-2 rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <Footprints className="h-5 w-5" aria-hidden="true" />
                          도보
                        </button>
                        <button
                          type="button"
                          onClick={() => void startDayGuide("car")}
                          className="bg-surface text-ink hover:bg-elevated-pressed pressable focus-visible:ring-ring text-subheading flex h-14 items-center justify-center gap-2 rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <Car className="h-5 w-5" aria-hidden="true" />
                          자동차
                        </button>
                      </div>
                      <p className="text-steel text-caption break-keep">
                        {currentLegs.length > 0
                          ? "대중교통은 장소 목록의 구간마다 있는 「대중교통 길찾기」로 카카오맵에서 열 수 있어요."
                          : "대중교통 길찾기는 좌표가 있는 장소가 2곳 이상일 때 장소 사이에 표시돼요."}
                      </p>
                    </div>
                  ) : null}

                  {dayGuideMode ? (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-ink text-subheading">
                            Day {activeDay} · {dayGuideMode === "walk" ? "도보" : "자동차"}
                            {dayGuideLoading ? " 경로 찾는 중…" : ""}
                          </p>
                          {!dayGuideLoading &&
                          dayGuideDistanceM != null &&
                          dayGuideDurationSec != null ? (
                            <p className="text-slate text-label tabular mt-0.5">
                              {dayGuideStops.length}곳 · {formatRouteDistance(dayGuideDistanceM)} ·{" "}
                              {formatRouteDuration(dayGuideDurationSec)}
                              {dayGuideTollFare != null && dayGuideTollFare > 0
                                ? ` · ${formatRouteTollFare(dayGuideTollFare)}`
                                : ""}
                            </p>
                          ) : null}
                          {dayGuideError ? (
                            <p className="text-error text-label mt-1">{dayGuideError}</p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={clearDayGuide}
                          className="text-steel hover:bg-surface -mt-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                          aria-label="코스 안내 닫기"
                        >
                          <X className="h-5 w-5" aria-hidden="true" />
                        </button>
                      </div>
                      {dayGuideMode === "car" &&
                      dayGuideRouteOptions &&
                      dayGuideRouteOptions.length > 1 ? (
                        <RouteOptionPicker
                          options={dayGuideRouteOptions}
                          selectedId={dayGuideSelectedRouteId}
                          onSelect={handleDayGuideSelectRoute}
                          disabled={dayGuideLoading}
                        />
                      ) : null}
                      {dayGuideShowTrafficLegend ? <TrafficLegend /> : null}
                      <button
                        type="button"
                        disabled={dayGuideStops.length < 2 || kakaoLaunching}
                        onClick={() => dayGuideMode && void launchKakaoRoute(dayGuideMode)}
                        aria-label={`카카오맵에서 Day ${activeDay} ${dayGuideMode === "walk" ? "도보" : "자동차"} 안내 시작`}
                        className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable focus-visible:ring-ring text-subheading flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
                      >
                        <Navigation className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                        {kakaoLaunching ? "카카오맵 여는 중…" : "카카오맵에서 안내 시작"}
                      </button>
                    </div>
                  ) : null}
                </div>
              )}
          </>
        )}
      </aside>

      {/* ── MAP AREA ── (모바일 편집 시 지도는 그대로 보이고 편집 패널이 하단 시트로 뜸) */}
      <div ref={mapAreaRef} className="relative flex-1 overflow-hidden">
        <KakaoMap
          markers={
            placeSearchOpen
              ? searchResultMarkers
              : [
                  ...mapMarkers,
                  ...(routeOrigin && placeRouteActive
                    ? [
                        {
                          id: "route-origin",
                          lat: routeOrigin.lat,
                          lng: routeOrigin.lng,
                          color: "#2563eb",
                          shape: "dot" as const,
                          label: "출",
                          zIndex: 8
                        } satisfies MapMarker
                      ]
                    : [])
                ]
          }
          selectedId={placeSearchOpen ? ps.searchDetailId : selectedMarkerId}
          onSelect={(id) => {
            if (id === "route-origin") return;
            if (placeSearchOpen) {
              ps.setSearchDetailId(id);
              return;
            }
            const src = markerSources.find((m) => m.markerId === id);
            if (!src) return;
            if (src.item.id !== selectedSearchPlace?.id) handleDismissRoute();
            setSelectedSearchPlace(src.item);
          }}
          onDeselect={() => {
            if (placeSearchOpen) {
              ps.setSearchDetailId(null);
              return;
            }
            if (placeRouteActive) return;
            handleDismissRoute();
            setSelectedSearchPlace(null);
          }}
          path={placeSearchOpen ? [] : placeRouteActive ? routePath : (dayGuidePath ?? coursePath)}
          onPathClick={(day) => setActiveDay(day)}
          // "장소 추가" 검색 중엔 코스 경로가 아니라 검색 결과가 카메라를 맡아야 하므로 fitPathKey를
          // 비워서(resetViewTrigger/autoResetViewTrigger가 대신 카메라를 움직인다) 지도 화면과
          // 동일하게 동작하게 한다.
          // 안내 모드가 아니면 처음 코스를 볼 때도 경로 전체가 (바텀시트에 안 가려진 영역 안에)
          // 보이도록 한 번 맞춘다 — 안 그러면 기본 지도 중심에서 시작해 경로가 시트에 가려지거나
          // 화면 밖에 있을 수 있다. mapResetNonce 를 키에 포함해서, 다른 조건이 그대로여도
          // "초기 상태로" 버튼을 누르면 강제로 다시 fit 되게 한다.
          fitPathKey={
            placeSearchOpen
              ? null
              : placeRouteActive && routeGuide && !routeGuide.loading
                ? `place-route-${routeGuide.mode}-${routeGuide.distanceM ?? "x"}-${selectedRouteId}-${routePath.length}`
                : dayGuideMode && dayGuidePath && !dayGuideLoading
                  ? `guide-${activeDay}-${dayGuideMode}-${dayGuideDistanceM ?? "x"}-${dayGuideSelectedRouteId}`
                  : mapMarkers.length > 0
                    ? `course-${id}-${mapMarkers.length}-${mapResetNonce}`
                    : null
          }
          pathSummary={
            placeRouteActive &&
            routeGuide &&
            !routeGuide.loading &&
            routeGuide.distanceM != null &&
            routeGuide.durationSec != null
              ? {
                  distanceM: routeGuide.distanceM,
                  durationSec: routeGuide.durationSec,
                  tollFare: routeGuide.tollFare ?? 0
                }
              : dayGuideMode &&
                  dayGuidePath &&
                  !dayGuideLoading &&
                  dayGuideDistanceM != null &&
                  dayGuideDurationSec != null
                ? {
                    distanceM: dayGuideDistanceM,
                    durationSec: dayGuideDurationSec,
                    tollFare: dayGuideTollFare ?? 0
                  }
                : null
          }
          bottomOverlayPx={mapBottomOverlayPx}
          myLocation={myLocation}
          focusMyLocationTrigger={focusMyLocationTrigger}
          resetViewTrigger={placeSearchOpen ? searchMapResetTrigger : 0}
          autoResetViewTrigger={placeSearchOpen ? ps.mapResetTrigger : 0}
          showZoomControl={showZoomControl}
        />

        {/* 테마 색상 범례 — 확대/축소 컨트롤(카카오 기본 줌 컨트롤, 오른쪽 위에 뜸, 모바일도 토글로 켤 수 있음)이
            켜져 있을 땐 화면 크기와 상관없이 윗변을 맞추고 바로 왼쪽에, 꺼져 있으면 오른쪽 끝에 붙인다.
            z-index는 상단 헤더(z-40)와 모바일 하단 시트 패널(z-30)보다도 낮게 둬서, 줌 컨트롤과
            마찬가지로 페이지를 스크롤해 지도가 헤더 아래로 넘어가거나 시트에 가리면 범례도 자연스럽게
            같이 가려지게 한다. */}
        {showThemeLegend && (
          <div
            className={`border-hairline bg-elevated/90 absolute top-0.5 right-3 z-20 rounded-xl border p-2.5 shadow-lg backdrop-blur-sm ${showZoomControl ? "right-11" : ""}`}
          >
            <p className="text-steel text-caption mb-1.5 font-semibold">테마 색상</p>
            <div className="space-y-1">
              {Object.entries(LCLSSYSTM1_COLORS).map(([code, color]) => (
                <div key={code} className="text-caption text-ink flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: color }}
                  />
                  {LCLSSYSTM1_LABELS[code] ?? code}
                </div>
              ))}
              {/* 카카오 검색 결과 마커(장소 추가 검색 시)는 카카오 브랜드 옐로우(#FEE500)로 표시된다 */}
              <div className="text-caption text-ink flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: "#FEE500" }}
                />
                카카오
              </div>
            </div>
          </div>
        )}

        {/* 지도 기능 드롭다운 — 지도 초기화 / 테마 색상 범례 / 내 위치.
            모바일에선 코스 패널이 하단 시트로 뜨므로, 그 시트 바로 위에 버튼이 오도록
            mapBottomOverlayPx(시트가 가리는 높이)만큼 띄운다. 데스크톱은 overlay가 0이라
            기존 bottom-4(16px)와 동일하게 유지된다. */}
        <div
          ref={mapMenuRef}
          className="absolute right-4 z-[61]"
          style={{ bottom: mapBottomOverlayPx + 16 }}
        >
          {mapMenuOpen && (
            <div className="border-hairline bg-elevated shadow-float absolute right-0 bottom-14 w-32 overflow-hidden rounded-2xl border py-1">
              <button
                type="button"
                onClick={() => {
                  if (placeSearchOpen) {
                    setSearchMapResetTrigger((n) => n + 1);
                    return;
                  }
                  if (dayGuideMode) clearDayGuide();
                  handleDismissRoute();
                  setSelectedSearchPlace(null);
                  setMapResetNonce((n) => n + 1);
                }}
                className="text-label text-ink hover:bg-surface focus-visible:bg-surface flex min-h-11 w-full items-center gap-2 px-3 py-2.5 text-left transition-colors focus-visible:outline-none"
              >
                <RotateCcw className="text-steel h-4 w-4 shrink-0" />
                초기화
              </button>
              <button
                type="button"
                onClick={() => {
                  if (myLocationStatus === "active") resetMyLocation();
                  else startMyLocation();
                }}
                className="text-label text-ink hover:bg-surface focus-visible:bg-surface flex min-h-11 w-full items-center justify-between px-3 py-2.5 text-left transition-colors focus-visible:outline-none"
              >
                <span className="flex items-center gap-2">
                  <LocateFixed
                    className={`text-steel h-4 w-4 shrink-0 ${myLocationStatus === "locating" ? "animate-pulse" : ""}`}
                  />
                  내 위치
                </span>
                {myLocationStatus === "active" && (
                  <Check className="text-brand-600 h-4 w-4 shrink-0" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowZoomControl((v) => !v)}
                className="text-label text-ink hover:bg-surface focus-visible:bg-surface flex min-h-11 w-full items-center justify-between px-3 py-2.5 text-left transition-colors focus-visible:outline-none"
              >
                <span className="flex items-center gap-2">
                  <ZoomIn className="text-steel h-4 w-4 shrink-0" />
                  확대/축소
                </span>
                {showZoomControl && <Check className="text-brand-600 h-4 w-4 shrink-0" />}
              </button>
              <button
                type="button"
                onClick={() => setShowThemeLegend((v) => !v)}
                className="text-label text-ink hover:bg-surface focus-visible:bg-surface flex min-h-11 w-full items-center justify-between px-3 py-2.5 text-left transition-colors focus-visible:outline-none"
              >
                <span className="flex items-center gap-2">
                  <Palette className="text-steel h-4 w-4 shrink-0" />
                  테마 범례
                </span>
                {showThemeLegend && <Check className="text-brand-600 h-4 w-4 shrink-0" />}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setMapMenuOpen((v) => !v)}
            className="pressable bg-elevated text-steel shadow-float hover:text-ink focus-visible:ring-ring flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
            aria-label="지도 기능 목록"
            aria-expanded={mapMenuOpen}
          >
            <MoreVertical className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* 토스트 — 저장·추가·오류 결과. 화면 읽기에도 바로 알린다 */}
      <div aria-live="polite" role="status" className="contents">
        {favoriteNotice && (
          <div className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center">
            <div className="bg-ink text-background text-label shadow-float animate-in fade-in slide-in-from-bottom-2 inline-flex max-w-full items-center gap-1.5 rounded-full px-4 py-2.5 font-semibold duration-200 motion-reduce:animate-none">
              {favoriteNotice.endsWith("했어요") && (
                <CircleCheck className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
              )}
              <span className="truncate">{favoriteNotice}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
