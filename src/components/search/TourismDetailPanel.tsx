"use client";

import { useEffect, useRef, useState, ViewTransition } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Star,
  Heart,
  Navigation,
  ChevronLeft,
  MessageCircle,
  PenLine,
  Plus,
  ExternalLink,
  Phone,
  Share2,
  ChevronDown,
  Footprints,
  Car,
  Loader2,
  MapPin,
  Clock,
  CalendarDays,
  CalendarOff,
  Info,
  X,
  ChevronRight
} from "lucide-react";
import type { SearchPlace } from "@/lib/search/kakaoSearch";
import type { TourismDetail } from "@/hooks/usePlaceSearch";
import { formatHomeEventPeriod } from "@/features/home/homePresentation";
import AccessibilitySection from "./AccessibilitySection";
import VisitVerdictCard from "./VisitVerdictCard";
import { useVisitNeeds } from "./useVisitNeeds";
import { haptic } from "@/lib/haptics";
import PlaceFieldCheckIn from "@/components/places/PlaceFieldCheckIn";
import { useAuth } from "@/context/AuthContext";
import { useAccessibility } from "@/context/AccessibilityContext";
import { buildPlaceReviewWritePath, REVIEW_BOARD_ID } from "@/lib/search/placeReviewHref";
import PlaceExtraInfoSection from "./PlaceExtraInfoSection";
import PlaceLiveStatusSection from "./PlaceLiveStatusSection";
import { isPlaceLiked } from "@/lib/supabase/placeLikes";
import { requireLoginOrRedirect } from "@/lib/auth/require-login-redirect";
import { useConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { RouteMode, RouteOption } from "@/lib/kakao/directions";
import {
  formatRouteDistance,
  formatRouteDuration,
  formatRouteTollFare
} from "@/lib/kakao/directions";
import RouteOptionPicker from "./RouteOptionPicker";
import TrafficLegend from "./TrafficLegend";
import { type RouteOriginPlace } from "./OriginPlacePicker";
import RouteEndpointsCard from "./RouteEndpointsCard";

export type { RouteOriginPlace };
export type RouteOriginPhase = "idle" | "searching" | "picked";

const REVIEW_PREVIEW_LENGTH = 60;

type PlaceReviewItem = {
  id: number;
  title: string;
  content: string;
  rating: number | null;
  created_at: string;
};

type ReviewState = {
  placeId: string;
  total: number;
  averageRating: number | null;
  reviews: PlaceReviewItem[];
};

// Tour API 텍스트에 &apos; &quot; 같은 HTML 엔티티가 그대로 섞여 오는 경우가 있어,
// {text}로 렌더링하기 전(=브라우저가 HTML로 파싱해주지 않는 경우) 직접 디코딩해준다.
const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " "
};
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, name) => HTML_ENTITIES[name])
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

// <br> 기준으로 줄바꿈하되, 원문에 섞인 공백/개행까지 살아남아 빈 줄이 생기지 않도록 각 줄을 trim한다.
// usetime/restdate의 실제 개행문자(\n)는 place 정규화 단계(syncEngine.ts의 formatUseTime/
// formatRestDate)에서 이미 항목 경계에 넣어 저장해두므로, 여기서는 <br>와 동일하게 나눠주기만 한다.
/** 줄바꿈·<br>·HTML 엔티티를 걷어낸 읽기용 한 줄 */
function toSpeechText(value: string) {
  return decodeHtmlEntities(value.replace(/<br\s*\/?>|\n/gi, ", "));
}

function renderWithLineBreaks(text: string) {
  const lines = text
    .split(/<br\s*\/?>|\n/gi)
    .map((l) => decodeHtmlEntities(l.trim()))
    .filter(Boolean);
  return lines.flatMap((line, i) => (i === 0 ? [line] : [<br key={i} />, line]));
}

// 지도·코스 검색 결과 상세 패널 — DB(tb_place) 출처와 카카오 로컬 검색 출처를 함께 다룬다.
// DB 출처: usePlaceSearch()의 tourismDetail 을 받아 실제 리뷰·접근성·상세내용을 보여준다.
// 카카오 출처(sp.source==="kakao"): DB 상세가 없으므로 좋아요 영속화·리뷰 작성 없이
// 간소화된 정보(주소/전화)와 플레이스홀더 리뷰, 카카오맵 외부 링크만 보여준다.
export type PlaceRouteGuideState = {
  mode: RouteMode;
  loading: boolean;
  error: string | null;
  distanceM: number | null;
  durationSec: number | null;
  tollFare?: number | null;
  routeOptions?: RouteOption[] | null;
  selectedRouteId?: string;
  onSelectRoute?: (id: string) => void;
  /** 자동차 + API 교통 데이터 있을 때 혼잡도 범례 */
  showTrafficLegend?: boolean;
  onOpenKakao: () => void;
  onClear: () => void;
};

export default function TourismDetailPanel({
  sp,
  detail,
  isLoading,
  onBack,
  onLikeChange,
  onAddToCourse,
  onStartRoute,
  onBeginRoute,
  routeOrigin = null,
  routeOriginPhase = "idle",
  onPickOrigin,
  onChangeOrigin,
  onDismissRoute,
  routeGuide
}: {
  sp: SearchPlace;
  detail: TourismDetail | null;
  isLoading: boolean;
  onBack: () => void;
  onLikeChange?: () => void;
  onAddToCourse?: () => void; // 넘기면 헤더에 "내 코스에 추가" 버튼 표시 (코스 편집 화면 전용)
  onStartRoute?: (mode: RouteMode) => void;
  onBeginRoute?: () => void;
  routeOrigin?: RouteOriginPlace | null;
  routeOriginPhase?: RouteOriginPhase;
  onPickOrigin?: (place: RouteOriginPlace) => void;
  onChangeOrigin?: () => void;
  onDismissRoute?: () => void;
  routeGuide?: PlaceRouteGuideState | null;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { easyMode } = useAccessibility();
  const { confirm: dialogConfirm, dialog: loginDialog } = useConfirmDialog();
  const isKakao = sp.source === "kakao";
  const [favorited, setFavorited] = useState(false);
  const [favoritePending, setFavoritePending] = useState(false);
  const [loginNotice, setLoginNotice] = useState(false);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const [favoriteSuccessMessage, setFavoriteSuccessMessage] = useState<string | null>(null);
  const favoriteSuccessTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loginNoticeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [overviewExpanded, setOverviewExpanded] = useState(false);
  const needIds = useVisitNeeds();
  // 즐겨찾기 하트가 살짝 튀는 모션(누른 직후 한 번)
  const [heartBounce, setHeartBounce] = useState(false);
  const liveStatusRef = useRef<HTMLDivElement | null>(null);
  // 대표 이미지를 지나 스크롤하면 위쪽 떠 있는 뒤로가기 줄이 흰 제목 바로 바뀐다(카카오맵 상세와 같은 동작).
  const [headerSolid, setHeaderSolid] = useState(false);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const shareToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 리뷰는 장소 id 별로 보관한다 — 다른 장소로 바뀌면 그 장소 응답이 올 때까지 "불러오는 중".
  const [reviewState, setReviewState] = useState<ReviewState | null>(null);
  const currentReviews = !isKakao && reviewState?.placeId === sp.id ? reviewState : null;
  const reviewsLoading = !isKakao && !currentReviews;
  const reviewTotal = currentReviews?.total ?? 0;
  const averageRating = currentReviews?.averageRating ?? null;
  const reviews = currentReviews?.reviews ?? [];
  const canStartRoute = Boolean(onBeginRoute);
  const routePanelOpen =
    canStartRoute &&
    (routeOriginPhase === "searching" || routeOriginPhase === "picked" || Boolean(routeGuide));
  const routeModePanelRef = useRef<HTMLDivElement | null>(null);
  const routeGuidePanelRef = useRef<HTMLDivElement | null>(null);
  const prevRouteGuideRef = useRef(false);

  // 카카오 출처는 contentid 가 없어(예: "kakao_123") 좋아요/리뷰 API 대상이 될 수 없다.
  const placeId = isKakao ? null : Number(sp.id);

  // 모바일 하단 시트에서 출발지 검색·수단 선택 패널이 화면 밖으로 밀리지 않도록 스크롤한다.
  useEffect(() => {
    if (!routePanelOpen) return;
    const frame = window.requestAnimationFrame(() => {
      routeModePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [routePanelOpen, routeOriginPhase]);

  // 경로 결과(로딩 포함)가 새로 열릴 때도 시트 안으로 맞춰 사용자가 인지하게 한다.
  useEffect(() => {
    const hasGuide = !!routeGuide;
    if (hasGuide && !prevRouteGuideRef.current) {
      const frame = window.requestAnimationFrame(() => {
        routeGuidePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      prevRouteGuideRef.current = true;
      return () => window.cancelAnimationFrame(frame);
    }
    prevRouteGuideRef.current = hasGuide;
  }, [routeGuide]);

  useEffect(() => {
    // 카카오 출처는 DB 상세가 없어 리뷰를 아예 보여주지 않는다.
    if (isKakao) return;
    const placeId = sp.id;
    let cancelled = false;
    fetch(`/api/tourism/place-reviews?contentId=${encodeURIComponent(placeId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return;
        setReviewState({
          placeId,
          total: json?.total ?? 0,
          averageRating: json?.average_rating ?? null,
          reviews: json?.reviews ?? []
        });
      })
      .catch(() => {
        if (!cancelled) setReviewState({ placeId, total: 0, averageRating: null, reviews: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [sp.id, isKakao]);

  const goWriteReview = async () => {
    // 비로그인 → 로그인 → 복귀 시에도 장소(contentId)·후기 게시판(board) 선택이 남도록
    // next 경로 전체를 한 덩어리로 인코딩해 넘긴다(placeReviewHref.test.ts 참고).
    const nextPath = buildPlaceReviewWritePath(sp.id);
    // 비로그인이면 로그인 화면으로 보내되, 장소/게시판 선택이 담긴 next 경로를 그대로 넘겨서
    // 로그인 후 돌아왔을 때 다시 선택하지 않아도 되게 한다. 네이티브 confirm() 대신 앱 톤에 맞는
    // 인앱 다이얼로그(useConfirmDialog)를 쓴다.
    if (!(await requireLoginOrRedirect(user, router, nextPath, dialogConfirm))) return;
    router.push(nextPath);
  };

  const goMoreReviews = () => {
    const params = new URLSearchParams({
      tab: "board",
      contentId: sp.id,
      boardId: String(REVIEW_BOARD_ID)
    });
    router.push(`/community?${params}`);
  };

  useEffect(() => {
    if (isKakao || !user || placeId == null) {
      queueMicrotask(() => setFavorited(false));
      return undefined;
    }
    let cancelled = false;
    isPlaceLiked(user.id, placeId)
      .then((liked) => {
        if (!cancelled) setFavorited(liked);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, placeId, isKakao]);

  useEffect(
    () => () => {
      if (favoriteSuccessTimeoutRef.current) clearTimeout(favoriteSuccessTimeoutRef.current);
      if (loginNoticeTimeoutRef.current) clearTimeout(loginNoticeTimeoutRef.current);
      if (shareToastTimeoutRef.current) clearTimeout(shareToastTimeoutRef.current);
    },
    []
  );

  const handleToggleFavorite = async () => {
    if (favoritePending) return;
    if (!user) {
      setLoginNotice(true);
      if (loginNoticeTimeoutRef.current) clearTimeout(loginNoticeTimeoutRef.current);
      loginNoticeTimeoutRef.current = setTimeout(() => setLoginNotice(false), 4000);
      return;
    }
    if (favoriteSuccessTimeoutRef.current) {
      clearTimeout(favoriteSuccessTimeoutRef.current);
      favoriteSuccessTimeoutRef.current = null;
    }
    setFavoriteError(null);
    const next = !favorited;
    setFavorited(next);
    setFavoritePending(true);
    haptic("tap");
    setHeartBounce(true);
    window.setTimeout(() => setHeartBounce(false), 180);
    try {
      let res: Response;
      try {
        res = await fetch("/api/places/favorite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ place_id: placeId })
        });
      } catch {
        // fetch() 자체가 던지는 건 브라우저의 영어 네트워크 에러(예: "Failed to fetch")라
        // 그대로 보여주지 않고 한글 메시지로 바꾼다.
        throw new Error("네트워크 연결을 확인해주세요.");
      }
      const json = (await res.json().catch(() => ({}))) as {
        favorited?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "즐겨찾기 저장에 실패했습니다.");
      const finalFavorited = typeof json.favorited === "boolean" ? json.favorited : next;
      setFavorited(finalFavorited);
      onLikeChange?.();
      setFavoriteSuccessMessage(finalFavorited ? "즐겨찾기에 추가했어요" : "즐겨찾기를 해제했어요");
      favoriteSuccessTimeoutRef.current = setTimeout(() => setFavoriteSuccessMessage(null), 2000);
    } catch (error) {
      // 낙관적으로 바꾼 하트를 되돌리고, 실패 이유와 "다시 시도"를 사용자가 닫을 때까지 보여준다.
      setFavorited(!next);
      haptic("error");
      const reason = error instanceof Error ? error.message : "즐겨찾기 저장에 실패했습니다.";
      setFavoriteError(
        `${next ? "즐겨찾기 추가" : "즐겨찾기 해제"}에 실패했어요. ${reason === "즐겨찾기 저장에 실패했습니다." ? "" : reason}`.trim()
      );
    } finally {
      setFavoritePending(false);
    }
  };

  const title = detail?.title ?? sp.name;
  const image = detail?.image ?? sp.image;
  const hasOverview = !!detail?.overview;
  const categoryLabel = isKakao ? sp.category?.split(" > ").pop() : detail?.category;

  // 축제/공연/행사(lclssystm1='EV')는 "휴무일" 개념이 없고 대신 행사 기간(eventstartdate ~
  // eventenddate)이 있다 — 주소와 시간 사이에 "기간"으로 보여주고 휴무일 행은 뺀다.
  const isEvent = detail?.categoryCode === "EV";
  const eventPeriod = formatHomeEventPeriod(detail?.event_start_date, detail?.event_end_date);

  // 기본 정보 목록 — DB 출처는 주소/시간/전화, 카카오 출처는 시간 정보가 없어 주소/전화만.
  const infoRows = isKakao
    ? [
        { label: "주소", value: sp.address || "-" },
        { label: "전화", value: sp.phone || "-" }
      ]
    : [
        { label: "주소", value: detail?.addr1 || "-" },
        ...(isEvent ? [{ label: "기간", value: eventPeriod || "-" }] : []),
        { label: "시간", value: detail?.use_time || "-" },
        ...(isEvent ? [] : [{ label: "휴무일", value: detail?.rest_date || "-" }]),
        { label: "전화", value: detail?.phone || "-" }
      ];

  const visitInfoSpeech = [
    "방문 정보",
    ...infoRows.map(
      ({ label, value }) => `${label} ${value === "-" ? "정보 없음" : toSpeechText(value)}`
    )
  ].join(". ");

  // 공유 — 지도 화면 딥링크(/map?contentId=)를 공유한다. 카카오 출처는 카카오맵 링크.
  const handleShare = async () => {
    const url = isKakao
      ? (sp.placeUrl ?? window.location.href)
      : `${window.location.origin}/map?contentId=${encodeURIComponent(sp.id)}`;
    const showToast = (message: string) => {
      if (shareToastTimeoutRef.current) clearTimeout(shareToastTimeoutRef.current);
      setShareToast(message);
      shareToastTimeoutRef.current = setTimeout(() => setShareToast(null), 2000);
    };
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // 사용자가 공유 시트를 닫은 경우는 조용히 끝낸다.
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("링크를 복사했어요");
    } catch {
      showToast("링크를 복사하지 못했어요");
    }
  };

  const phoneValue = isKakao ? sp.phone : detail?.phone;
  const phoneHref = phoneValue ? `tel:${phoneValue.replace(/[^\d+~-]/g, "").split("~")[0]}` : null;
  const sectionTitle = `text-ink ${easyMode ? "text-title" : "text-heading"}`;
  const section = "bg-elevated px-5 py-5";
  const toastClass =
    "fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-gray-900 px-4 py-3 text-label whitespace-nowrap text-white shadow-float";

  // 액션 4칸 — 같은 너비 타일: 48px 틴트 사각 아이콘 + 라벨.
  const actionTile =
    "pressable pressable-row focus-visible:ring-ring flex min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-2xl text-label font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40";
  const actionIcon = "flex h-12 w-12 items-center justify-center rounded-2xl";

  // "현장 제보 보기" — 실시간 상황(시민 제보) 섹션으로 이동해 읽기 위치를 옮긴다.
  const showLiveReports = () => {
    const target = liveStatusRef.current;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    const heading = target.querySelector<HTMLElement>("#place-live-status-title");
    if (heading && !heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
  };

  const VISIT_ICONS: Record<string, typeof MapPin> = {
    주소: MapPin,
    기간: CalendarDays,
    시간: Clock,
    휴무일: CalendarOff,
    전화: Phone
  };

  const backButton = (
    <button
      onClick={onBack}
      aria-label="뒤로가기"
      className={`pressable text-ink focus-visible:ring-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-shadow focus-visible:ring-2 focus-visible:outline-none ${headerSolid ? "bg-transparent" : "bg-elevated/95 shadow-float backdrop-blur-sm"}`}
    >
      <ChevronLeft className="h-6 w-6" strokeWidth={2.25} />
    </button>
  );

  return (
    <div
      className="bg-canvas flex min-h-0 flex-1 flex-col overflow-y-auto"
      onScroll={(e) => {
        const threshold = (heroRef.current?.offsetHeight ?? 0) - 64;
        const next = e.currentTarget.scrollTop > Math.max(8, threshold);
        if (next !== headerSolid) setHeaderSolid(next);
      }}
    >
      {/* 뒤로가기 줄 — 이미지 위에서는 떠 있는 원형 버튼, 이미지를 지나면 흰 제목 바. */}
      <div className="pointer-events-none sticky top-0 z-10 -mb-16 h-16 shrink-0">
        <div
          aria-hidden="true"
          className={`bg-elevated absolute inset-0 shadow-[0_1px_0_var(--color-hairline-soft)] transition-opacity duration-200 ${headerSolid ? "opacity-100" : "opacity-0"}`}
        />
        <div className="pointer-events-auto relative flex h-full items-center gap-2 px-3">
          {backButton}
          <p
            aria-hidden="true"
            className={`text-ink text-subheading min-w-0 flex-1 truncate transition-opacity duration-200 ${headerSolid ? "opacity-100" : "opacity-0"}`}
          >
            {title}
          </p>
        </div>
      </div>

      {/* 대표 이미지 — 시트 폭 그대로 16:9 */}
      {image ? (
        <div
          ref={heroRef}
          className="bg-surface relative aspect-video w-full shrink-0 overflow-hidden"
        >
          {/* 결과 행 썸네일 → 대표 이미지 공유 요소 모프(목록에서 고른 경우에만 이어진다) */}
          <ViewTransition name={`place-${sp.id}`} share="morph" default="none">
            <Image
              src={image}
              alt={title}
              fill
              sizes="(min-width: 768px) 400px, 100vw"
              unoptimized
              className="object-cover"
            />
          </ViewTransition>
        </div>
      ) : isLoading && !isKakao ? (
        <div className="skeleton aspect-video w-full shrink-0 rounded-none" aria-hidden="true" />
      ) : (
        <div className="bg-elevated h-16 shrink-0" aria-hidden="true" />
      )}

      {!isKakao && isLoading ? (
        <div role="status" aria-label="장소 정보를 불러오는 중…" className="space-y-2">
          <div className="bg-elevated space-y-3 px-5 pt-4 pb-5">
            <div className="skeleton h-3.5 w-16" />
            <div className="skeleton h-7 w-2/3" />
            <div className="skeleton h-4 w-1/3" />
            <div className="grid grid-cols-4 gap-2 pt-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex flex-col items-center gap-2">
                  <div className="skeleton h-12 w-12 rounded-2xl" />
                  <div className="skeleton h-3 w-10" />
                </div>
              ))}
            </div>
          </div>
          <div className="bg-elevated space-y-3 px-5 py-5">
            <div className="skeleton h-5 w-20" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-4 w-5/6" />
            <div className="skeleton h-4 w-2/3" />
          </div>
        </div>
      ) : (
        <div className="flex-1 space-y-2 pb-6">
          {/* 제목 블록 — 분류 · 이름 · 평점 · 접근성 판단 배지 · 액션 4칸 */}
          <div className="bg-elevated px-5 pt-4 pb-3">
            {categoryLabel && (
              <p className={`text-accent font-semibold ${easyMode ? "text-body" : "text-label"}`}>
                {categoryLabel}
              </p>
            )}
            <h2
              className={`text-ink mt-0.5 break-keep ${easyMode ? "text-display" : "text-title"}`}
              aria-live="polite"
            >
              {title}
            </h2>
            {!isKakao && (
              <p
                className={`text-steel mt-1.5 flex flex-wrap items-center gap-x-1.5 ${easyMode ? "text-body" : "text-label"}`}
              >
                {averageRating != null && averageRating > 0 ? (
                  <>
                    <span className="inline-flex items-center gap-0.5">
                      <Star className="fill-gold-400 text-gold-400 h-4 w-4" aria-hidden="true" />
                      <span className="text-ink tabular font-bold">{averageRating.toFixed(1)}</span>
                    </span>
                    <span aria-hidden="true" className="text-mute">
                      ·
                    </span>
                    <span>
                      후기 <span className="tabular">{reviewTotal}</span>
                    </span>
                  </>
                ) : reviewsLoading ? (
                  <span className="skeleton inline-block h-4 w-20" />
                ) : (
                  <span>후기 없음</span>
                )}
                {(detail?.like_count ?? 0) > 0 ? (
                  <>
                    <span aria-hidden="true" className="text-mute">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <Heart className="h-3.5 w-3.5 fill-red-400 text-red-400" aria-hidden="true" />
                      즐겨찾기 <span className="tabular">{detail?.like_count}</span>
                    </span>
                  </>
                ) : null}
              </p>
            )}

            {/* 방문 판단 — 제목 바로 아래. 판단 → 근거 칩 → 자료 시각 → 대안 행동 순. */}
            <VisitVerdictCard
              contentId={sp.id}
              isKakao={isKakao}
              accessibility={detail?.accessibility ?? []}
              needIds={needIds}
              sourceUpdatedAt={detail?.source_updated_at ?? null}
              useTime={detail?.use_time ?? null}
              restDate={isEvent ? null : (detail?.rest_date ?? null)}
              phoneHref={phoneHref}
              easyMode={easyMode}
              onShowReports={isKakao ? undefined : showLiveReports}
            />

            {/* 액션 — 같은 너비 4칸. 카카오 출처는 저장 대상(DB row)이 없어 즐겨찾기 대신 카카오맵 링크. */}
            <div className="-mx-2 mt-4 grid grid-cols-4 gap-1">
              {!isKakao ? (
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  aria-pressed={favorited}
                  aria-busy={favoritePending}
                  className={`${actionTile} text-ink`}
                >
                  <span
                    className={`${actionIcon} bg-red-50 text-red-500 dark:bg-red-900/30 dark:text-red-300`}
                  >
                    <Heart
                      className={`h-6 w-6 transition-transform duration-150 ease-out motion-reduce:transition-none ${favorited ? "fill-current" : ""} ${heartBounce ? "scale-125" : "scale-100"}`}
                      strokeWidth={favorited ? 2.25 : 2}
                      aria-hidden="true"
                    />
                  </span>
                  {favorited ? "저장됨" : "즐겨찾기"}
                </button>
              ) : sp.placeUrl ? (
                <a
                  href={sp.placeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${actionTile} text-ink`}
                >
                  <span className={`${actionIcon} bg-gold-50 text-gold-600 dark:text-gold-300`}>
                    <ExternalLink className="h-6 w-6" aria-hidden="true" />
                  </span>
                  카카오맵
                  <span className="sr-only">(새 창)</span>
                </a>
              ) : (
                <span aria-hidden="true" />
              )}
              <button
                type="button"
                onClick={() => onBeginRoute?.()}
                disabled={!canStartRoute}
                aria-expanded={routePanelOpen}
                aria-controls="route-mode-panel"
                className={`${actionTile} text-ink`}
              >
                <span
                  className={`${actionIcon} ${routePanelOpen ? "bg-navy-500 text-white" : "bg-navy-50 text-navy-500 dark:text-navy-300"}`}
                >
                  <Navigation className="h-6 w-6" aria-hidden="true" />
                </span>
                경로
              </button>
              {phoneHref ? (
                <a
                  href={phoneHref}
                  aria-label={`전화 ${phoneValue}`}
                  className={`${actionTile} text-ink`}
                >
                  <span className={`${actionIcon} bg-accent-soft text-accent-soft-foreground`}>
                    <Phone className="h-6 w-6" aria-hidden="true" />
                  </span>
                  전화
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-label="전화번호 정보 없음"
                  className={`${actionTile} text-ink`}
                >
                  <span className={`${actionIcon} bg-surface text-stone`}>
                    <Phone className="h-6 w-6" aria-hidden="true" />
                  </span>
                  전화
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleShare()}
                className={`${actionTile} text-ink`}
              >
                <span className={`${actionIcon} bg-surface text-slate`}>
                  <Share2 className="h-6 w-6" aria-hidden="true" />
                </span>
                공유
              </button>
            </div>

            {!onAddToCourse && !isKakao ? (
              <Link
                href={`/place/${encodeURIComponent(sp.id)}`}
                className="pressable-row text-slate text-label mt-1 flex min-h-11 items-center justify-between gap-2 rounded-xl px-2 font-semibold"
              >
                이 장소 안내 페이지 보기
                <ChevronRight className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            ) : null}

            {/* 코스 편집 화면 전용 — 이 화면의 주 행동 */}
            {onAddToCourse && !isKakao ? (
              <button
                onClick={onAddToCourse}
                className="pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-ring text-subheading mt-3 mb-2 flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
              >
                <Plus className="h-5 w-5" strokeWidth={2.25} />
                코스에 추가
              </button>
            ) : null}
            {/* 카카오 검색 결과는 우리 DB에 없는 장소라 place_id가 없어 코스에 저장할 수 없다 —
                "코스에 추가" 버튼 대신 이유를 안내한다. */}
            {onAddToCourse && isKakao ? (
              <p className="bg-gold-50 text-gold-800 dark:text-gold-200 text-label mt-3 mb-2 rounded-xl px-3.5 py-3">
                다대유 미등록 장소라 코스에 추가할 수 없어요
              </p>
            ) : null}
          </div>

          {canStartRoute && routePanelOpen ? (
            <div id="route-mode-panel" ref={routeModePanelRef} className="bg-elevated px-4 py-4">
              <div ref={routeGuidePanelRef}>
                <RouteEndpointsCard
                  destinationName={title}
                  origin={routeOrigin}
                  searching={routeOriginPhase === "searching"}
                  onPickOrigin={onPickOrigin}
                  onChangeOrigin={onChangeOrigin}
                  onClose={onDismissRoute ?? routeGuide?.onClear}
                >
                  {routeOriginPhase === "picked" && routeOrigin && !routeGuide ? (
                    <div className="space-y-2">
                      <p className="text-steel text-label">이동 수단</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onStartRoute?.("walk")}
                          className="pressable bg-elevated text-ink focus-visible:ring-ring text-subheading flex h-12 items-center justify-center gap-1.5 rounded-2xl px-3 whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <Footprints className="h-5 w-5" aria-hidden="true" />
                          도보
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartRoute?.("car")}
                          className="pressable bg-elevated text-ink focus-visible:ring-ring text-subheading flex h-12 items-center justify-center gap-1.5 rounded-2xl px-3 whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <Car className="h-5 w-5" aria-hidden="true" />
                          자동차
                        </button>
                      </div>
                    </div>
                  ) : routeGuide ? (
                    <div className="space-y-2.5">
                      <p className="text-steel text-label flex items-center gap-1.5">
                        {routeGuide.loading ? (
                          <Loader2 className="text-accent h-4 w-4 shrink-0 animate-spin" />
                        ) : null}
                        {routeGuide.mode === "walk" ? "도보" : "자동차"}
                        {routeGuide.loading ? " 경로를 찾는 중…" : " 경로"}
                      </p>
                      {routeGuide.loading ? (
                        <div className="skeleton h-7 w-32" aria-hidden="true" />
                      ) : routeGuide.distanceM != null && routeGuide.durationSec != null ? (
                        <p className="text-ink text-title tabular">
                          {formatRouteDuration(routeGuide.durationSec)}
                          <span className="text-steel text-label ml-2">
                            {formatRouteDistance(routeGuide.distanceM)}
                            {routeGuide.tollFare != null && routeGuide.tollFare > 0
                              ? ` · ${formatRouteTollFare(routeGuide.tollFare)}`
                              : ""}
                          </span>
                        </p>
                      ) : null}
                      {routeGuide.error ? (
                        <p className="text-error text-label">{routeGuide.error}</p>
                      ) : null}
                      {routeGuide.mode === "car" &&
                      routeGuide.routeOptions &&
                      routeGuide.routeOptions.length > 1 &&
                      routeGuide.onSelectRoute ? (
                        <RouteOptionPicker
                          options={routeGuide.routeOptions}
                          selectedId={
                            routeGuide.selectedRouteId ?? routeGuide.routeOptions[0]?.id ?? "0"
                          }
                          onSelect={routeGuide.onSelectRoute}
                          disabled={routeGuide.loading}
                        />
                      ) : null}
                      {routeGuide.showTrafficLegend ? <TrafficLegend /> : null}
                      <button
                        type="button"
                        disabled={routeGuide.loading}
                        onClick={routeGuide.onOpenKakao}
                        className="pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-ring text-subheading flex h-12 w-full items-center justify-center rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
                      >
                        카카오맵에서 안내 시작
                      </button>
                    </div>
                  ) : null}
                </RouteEndpointsCard>
              </div>
            </div>
          ) : null}

          {/* 로그인 안내·즐겨찾기·공유 토스트 — body에 직접 포탈해서, 시트 등 조상 요소의 transform 때문에
              fixed 위치가 화면 중앙이 아니라 그 조상 기준으로 틀어지는 걸 막는다. */}
          {loginNotice &&
            createPortal(
              <div role="status" className={toastClass}>
                즐겨찾기는 로그인 후 이용할 수 있어요
              </div>,
              document.body
            )}
          {shareToast &&
            createPortal(
              <div role="status" className={toastClass}>
                {shareToast}
              </div>,
              document.body
            )}

          {/* 즐겨찾기 저장 실패 — 하트만 조용히 되돌리지 않고, 닫을 때까지 이유와 재시도를 보여준다 */}
          {favoriteError ? (
            <div className="bg-elevated px-4 py-3">
              <div
                role="alert"
                className="flex items-center gap-2 rounded-2xl bg-red-50 py-2 pr-1 pl-4 dark:bg-red-900/30"
              >
                <p className="text-label min-w-0 flex-1 text-red-900 dark:text-red-200">
                  {favoriteError}
                </p>
                <button
                  type="button"
                  onClick={() => void handleToggleFavorite()}
                  disabled={favoritePending}
                  className="pressable bg-elevated text-ink text-label flex min-h-11 shrink-0 items-center rounded-xl px-3 font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  다시 시도
                </button>
                <button
                  type="button"
                  aria-label="안내 닫기"
                  onClick={() => setFavoriteError(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-red-800 dark:text-red-200"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}

          {/* 즐겨찾기 저장 성공 토스트 */}
          {favoriteSuccessMessage &&
            !favoriteError &&
            createPortal(
              <div role="status" className={toastClass}>
                {favoriteSuccessMessage}
              </div>,
              document.body
            )}

          {/* 방문 정보 — 제목을 눌러 읽으면(음성 읽어주기) 제목만이 아니라 주소·시간·휴무일·전화를
              모두 읽는다(data-speak-text). 각 행을 누르면 그 행만 읽는다. */}
          <section aria-labelledby="place-visit-info-title" className={section}>
            <h3
              id="place-visit-info-title"
              data-speakable="true"
              data-speak-text={visitInfoSpeech}
              tabIndex={0}
              className={`mb-1 ${sectionTitle}`}
            >
              방문 정보
            </h3>
            <dl className="divide-hairline-soft divide-y">
              {infoRows.map(({ label, value }) => {
                const Icon = VISIT_ICONS[label] ?? Info;
                return (
                  <div
                    key={label}
                    data-speakable
                    className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3"
                  >
                    <dt
                      className={`text-steel flex shrink-0 items-center gap-2 ${easyMode ? "text-body w-24" : "text-label w-[4.75rem]"}`}
                    >
                      <Icon className="text-stone h-5 w-5 shrink-0" aria-hidden="true" />
                      {label}
                    </dt>
                    <dd
                      className={`min-w-0 flex-1 basis-[11rem] break-words ${value === "-" ? "text-stone" : "text-ink"} ${easyMode ? "text-subheading" : "text-body"}`}
                      data-speakable="true"
                      tabIndex={0}
                      aria-label={`${label} ${value === "-" ? "정보 없음" : toSpeechText(value)}`}
                    >
                      {value === "-" ? "정보 없음" : renderWithLineBreaks(value)}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>

          {/* 오늘 직접 가봤어요 — 10초 현장 인증 체크인 */}
          <PlaceFieldCheckIn placeKey={sp.id} placeTitle={sp.name} />

          {/* 접근성 정보 (DB 출처만) — 판단에 가장 중요해 방문 정보 바로 아래 */}
          {!isKakao && detail?.accessibility && detail.accessibility.length > 0 && (
            <div className={section}>
              <AccessibilitySection groups={detail.accessibility} />
            </div>
          )}

          {/* 요금·장애인 할인·부가정보 */}
          {!isKakao ? (
            <div className={section}>
              <PlaceExtraInfoSection
                contentId={sp.id}
                phone={detail?.phone ?? null}
                easyMode={easyMode}
              />
            </div>
          ) : null}

          {/* 실시간 상황(시민 제보) + 정보 제보 — DB 장소만(카카오 출처는 contentid 가 없다) */}
          {!isKakao ? (
            <div ref={liveStatusRef} className={`${section} scroll-mt-16`}>
              <PlaceLiveStatusSection contentId={sp.id} placeName={title} easyMode={easyMode} />
            </div>
          ) : null}

          {/* 상세 내용(overview, DB 출처) */}
          {!isKakao ? (
            <section className={section}>
              <h3 className={`mb-2 ${sectionTitle}`}>소개</h3>
              <p
                className={`${easyMode ? "text-subheading leading-loose font-normal" : "text-body"} text-slate break-keep ${overviewExpanded ? "" : "line-clamp-4"}`}
                tabIndex={0}
                aria-label={`상세내용 ${
                  hasOverview
                    ? decodeHtmlEntities((detail?.overview ?? "").replace(/<br\s*\/?>|\n/g, " "))
                    : "없음"
                }`}
              >
                {hasOverview ? renderWithLineBreaks(detail?.overview ?? "") : "상세내용이 없습니다"}
              </p>
              {hasOverview && (
                <button
                  type="button"
                  aria-expanded={overviewExpanded}
                  onClick={() => setOverviewExpanded((v) => !v)}
                  className="pressable bg-surface text-ink text-label mt-3 flex min-h-11 w-full items-center justify-center gap-0.5 rounded-xl font-semibold"
                >
                  {overviewExpanded ? "접기" : "더보기"}
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 transition-transform ${overviewExpanded ? "rotate-180" : ""}`}
                  />
                </button>
              )}
              <p className="text-stone text-caption mt-2">출처: ⓒ한국관광공사</p>
            </section>
          ) : null}

          {/* 리뷰 — 카카오 출처는 DB 상세가 없어 리뷰 자체를 보여주지 않는다 */}
          {!isKakao && (
            <section className={section}>
              <div className="mb-2 flex items-center gap-1.5">
                <h3
                  className={sectionTitle}
                  data-speakable="true"
                  tabIndex={0}
                  aria-label={`리뷰 ${reviewTotal}개`}
                >
                  리뷰
                </h3>
                <span className="text-accent text-subheading tabular">{reviewTotal}</span>
                <div className="ml-auto flex items-center gap-1">
                  {reviewTotal > 0 && (
                    <button
                      type="button"
                      onClick={goMoreReviews}
                      className="text-steel hover:text-ink text-label flex min-h-11 items-center px-2 md:min-h-9"
                    >
                      더보기
                    </button>
                  )}
                  {reviewsLoading || reviews.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => void goWriteReview()}
                      className="pressable bg-accent-soft text-accent-soft-foreground text-label flex min-h-11 items-center gap-1 rounded-xl px-3 font-semibold whitespace-nowrap md:min-h-9"
                    >
                      <PenLine className="h-4 w-4" aria-hidden="true" />
                      리뷰 쓰기
                    </button>
                  ) : null}
                </div>
              </div>
              {reviewsLoading ? (
                <div role="status" aria-label="불러오는 중…" className="space-y-3 pt-2">
                  {[0, 1].map((i) => (
                    <div key={i} className="space-y-2">
                      <div className="skeleton h-4 w-1/2" />
                      <div className="skeleton h-3.5 w-full" />
                    </div>
                  ))}
                </div>
              ) : reviews.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <span className="bg-surface text-steel flex h-12 w-12 items-center justify-center rounded-full">
                    <MessageCircle className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="text-ink text-subheading mt-3">아직 후기가 없어요</p>
                  <p className="text-steel text-label mt-0.5">다녀온 경험을 남겨 주세요</p>
                  <button
                    type="button"
                    onClick={() => void goWriteReview()}
                    className="pressable bg-surface text-ink text-label mt-4 flex h-11 items-center gap-1.5 rounded-2xl px-5 font-semibold whitespace-nowrap"
                  >
                    <PenLine className="h-4 w-4" aria-hidden="true" />첫 후기 남기기
                  </button>
                </div>
              ) : (
                <ul className="divide-hairline-soft -mx-5 divide-y">
                  {reviews.map((r) => (
                    <li key={r.id}>
                      <button
                        onClick={() => router.push(`/community/${r.id}`)}
                        aria-label={[
                          r.title,
                          r.rating != null ? `별점 ${r.rating}점` : null,
                          r.content
                        ]
                          .filter(Boolean)
                          .join(", ")}
                        data-speakable="true"
                        className="pressable-row block w-full px-5 py-3.5 text-left"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-ink text-subheading truncate">{r.title}</span>
                          {r.rating != null && (
                            <span className="text-label flex shrink-0 items-center gap-0.5">
                              <Star
                                className="fill-gold-400 text-gold-400 h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span className="text-ink tabular font-semibold">{r.rating}</span>
                            </span>
                          )}
                        </div>
                        <p aria-hidden="true" className="text-steel text-label line-clamp-2">
                          {r.content.length > REVIEW_PREVIEW_LENGTH
                            ? `${r.content.slice(0, REVIEW_PREVIEW_LENGTH)}...`
                            : r.content}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
      {loginDialog}
    </div>
  );
}
