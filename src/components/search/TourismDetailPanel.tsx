"use client";

import { useEffect, useRef, useState } from "react";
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
  Loader2
} from "lucide-react";
import type { SearchPlace } from "@/lib/search/kakaoSearch";
import type { TourismDetail } from "@/hooks/usePlaceSearch";
import { formatHomeEventPeriod } from "@/features/home/homePresentation";
import AccessibilitySection from "./AccessibilitySection";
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

  const infoLabelText = easyMode ? "text-base w-16" : "text-[13px] w-12 leading-relaxed";
  const infoValueText = easyMode ? "text-base leading-relaxed" : "text-sm leading-relaxed";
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
  const sectionTitle = `text-ink font-semibold tracking-[-0.01em] ${easyMode ? "text-lg" : "text-base"}`;
  const actionButton =
    "flex min-h-[4.25rem] flex-1 flex-col items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";
  const actionIcon = "flex h-10 w-10 items-center justify-center rounded-full";

  return (
    <div className="bg-background flex min-h-0 flex-1 flex-col overflow-y-auto">
      {/* 헤더 */}
      <div className="border-hairline bg-background/95 sticky top-0 z-10 flex h-14 shrink-0 items-center gap-1 border-b px-2 backdrop-blur-sm">
        <button
          onClick={onBack}
          aria-label="뒤로가기"
          className="text-ink hover:bg-surface-soft focus-visible:ring-brand-500 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2
          className="text-ink min-w-0 flex-1 truncate text-[15px] font-semibold"
          aria-live="polite"
        >
          {title}
        </h2>
        {onAddToCourse && !isKakao && (
          <button
            onClick={onAddToCourse}
            className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-brand-500 mr-1 flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <Plus className="h-4 w-4" />
            코스에 추가
          </button>
        )}
      </div>

      {/* 카카오 검색 결과는 우리 DB에 없는 장소라 place_id가 없어 코스에 저장할 수 없다 —
          "코스에 추가" 버튼 대신 이유를 안내한다. */}
      {onAddToCourse && isKakao && (
        <p className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          카카오 검색 결과는 아직 다대유에 등록되지 않은 장소라 코스에 추가할 수 없어요.
        </p>
      )}

      {/* 이미지 */}
      {image ? (
        <Image
          src={image}
          alt={title}
          width={640}
          height={360}
          unoptimized
          className="bg-surface h-36 w-full shrink-0 object-cover md:h-44"
        />
      ) : null}

      {!isKakao && isLoading ? (
        <div role="status" aria-label="장소 정보를 불러오는 중…" className="space-y-3 p-4">
          <div className="bg-surface h-3 w-16 animate-pulse rounded" />
          <div className="bg-surface h-6 w-2/3 animate-pulse rounded" />
          <div className="bg-surface h-3 w-1/3 animate-pulse rounded" />
          <div className="flex gap-2 pt-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-surface h-16 flex-1 animate-pulse rounded-xl" />
            ))}
          </div>
          <div className="bg-surface h-24 w-full animate-pulse rounded-xl" />
        </div>
      ) : (
        <div className="divide-hairline flex-1 divide-y">
          {/* 제목 + 평점 — 카카오 출처는 리뷰가 없어 평점도 표시하지 않는다 */}
          <div className="px-4 pt-4 pb-2">
            {categoryLabel && (
              <p className={`text-steel ${easyMode ? "text-base" : "text-[13px]"}`}>
                {categoryLabel}
              </p>
            )}
            <h3
              className={`text-ink mt-0.5 leading-snug font-bold tracking-[-0.02em] break-keep ${easyMode ? "text-2xl" : "text-[22px]"}`}
            >
              {title}
            </h3>
            {!isKakao && (
              <p
                className={`text-steel mt-1.5 flex flex-wrap items-center gap-x-1.5 ${easyMode ? "text-base" : "text-sm"}`}
              >
                {averageRating != null && averageRating > 0 ? (
                  <>
                    <span className="inline-flex items-center gap-0.5">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                      <span className="text-ink font-semibold">{averageRating.toFixed(1)}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>후기 {reviewTotal}개</span>
                  </>
                ) : reviewsLoading ? (
                  <span className="bg-surface inline-block h-4 w-20 animate-pulse rounded" />
                ) : (
                  <span>후기 없음</span>
                )}
                {(detail?.like_count ?? 0) > 0 ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Heart className="h-3.5 w-3.5 fill-red-400 text-red-400" aria-hidden="true" />
                      즐겨찾기 {detail?.like_count}
                    </span>
                  </>
                ) : null}
              </p>
            )}

            {/* 액션 — 아이콘+라벨 버튼 한 줄. "내 코스"는 지도 브라우징 중엔 대상 코스/Day 가 애매해 숨김.
                즐겨찾기는 카카오 출처엔 저장 대상(DB row)이 없어 숨긴다. */}
            <div className="mt-3 flex gap-1">
              {!isKakao && (
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  aria-pressed={favorited}
                  aria-busy={favoritePending}
                  className={`${actionButton} hover:bg-surface-soft ${favorited ? "text-red-600" : "text-ink"}`}
                >
                  <span className={`${actionIcon} ${favorited ? "bg-red-50" : "bg-surface"}`}>
                    <Heart
                      className={`h-5 w-5 ${favorited ? "fill-red-500 text-red-500" : ""}`}
                      aria-hidden="true"
                    />
                  </span>
                  즐겨찾기
                </button>
              )}
              <button
                type="button"
                onClick={() => onBeginRoute?.()}
                disabled={!canStartRoute}
                aria-expanded={routePanelOpen}
                aria-controls="route-mode-panel"
                className={`${actionButton} hover:bg-surface-soft ${routePanelOpen ? "text-blue-700" : "text-ink"}`}
              >
                <span
                  className={`${actionIcon} ${routePanelOpen ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-600"}`}
                >
                  <Navigation className="h-5 w-5" aria-hidden="true" />
                </span>
                경로안내
              </button>
              {phoneHref ? (
                <a
                  href={phoneHref}
                  aria-label={`전화 ${phoneValue}`}
                  className={`${actionButton} text-ink hover:bg-surface-soft`}
                >
                  <span className={`${actionIcon} bg-surface`}>
                    <Phone className="h-5 w-5" aria-hidden="true" />
                  </span>
                  전화
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => void handleShare()}
                className={`${actionButton} text-ink hover:bg-surface-soft`}
              >
                <span className={`${actionIcon} bg-surface`}>
                  <Share2 className="h-5 w-5" aria-hidden="true" />
                </span>
                공유
              </button>
            </div>
          </div>

          {canStartRoute && routePanelOpen ? (
            <div id="route-mode-panel" ref={routeModePanelRef} className="px-4 py-4">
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
                      <p className="text-steel text-xs font-semibold">이동 수단</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onStartRoute?.("walk")}
                          className="border-hairline bg-background text-ink hover:border-stone focus-visible:ring-brand-500 flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]"
                        >
                          <Footprints className="h-4 w-4" aria-hidden="true" />
                          도보
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartRoute?.("car")}
                          className="border-hairline bg-background text-ink hover:border-stone focus-visible:ring-brand-500 flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]"
                        >
                          <Car className="h-4 w-4" aria-hidden="true" />
                          자동차
                        </button>
                      </div>
                    </div>
                  ) : routeGuide ? (
                    <div className="space-y-2.5">
                      <p className="text-steel flex items-center gap-1.5 text-xs font-semibold">
                        {routeGuide.loading ? (
                          <Loader2 className="text-accent h-3.5 w-3.5 shrink-0 animate-spin" />
                        ) : null}
                        {routeGuide.mode === "walk" ? "도보" : "자동차"}
                        {routeGuide.loading ? " 경로를 찾는 중…" : " 경로"}
                      </p>
                      {!routeGuide.loading &&
                      routeGuide.distanceM != null &&
                      routeGuide.durationSec != null ? (
                        <p className="text-ink text-lg font-bold tracking-[-0.01em]">
                          {formatRouteDuration(routeGuide.durationSec)}
                          <span className="text-steel ml-2 text-[13px] font-medium">
                            {formatRouteDistance(routeGuide.distanceM)}
                            {routeGuide.tollFare != null && routeGuide.tollFare > 0
                              ? ` · ${formatRouteTollFare(routeGuide.tollFare)}`
                              : ""}
                          </span>
                        </p>
                      ) : null}
                      {routeGuide.error ? (
                        <p className="text-error text-xs">{routeGuide.error}</p>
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
                        className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-brand-500 flex h-12 w-full items-center justify-center rounded-xl text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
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
              <div
                role="status"
                className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2.5 text-xs whitespace-nowrap text-white shadow-lg"
              >
                즐겨찾기는 로그인 후 이용할 수 있어요
              </div>,
              document.body
            )}
          {shareToast &&
            createPortal(
              <div
                role="status"
                className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2.5 text-xs whitespace-nowrap text-white shadow-lg"
              >
                {shareToast}
              </div>,
              document.body
            )}

          {/* 즐겨찾기 저장 실패 — 하트만 조용히 되돌리지 않고, 닫을 때까지 이유와 재시도를 보여준다 */}
          {favoriteError ? (
            <div className="px-4 py-3">
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3"
              >
                <p className="min-w-0 flex-1 text-xs leading-relaxed text-red-900">
                  {favoriteError}
                </p>
                <button
                  type="button"
                  onClick={() => void handleToggleFavorite()}
                  disabled={favoritePending}
                  className="bg-primary text-primary-foreground flex min-h-11 shrink-0 items-center rounded-full px-3 text-xs font-semibold whitespace-nowrap disabled:opacity-50 md:min-h-8"
                >
                  다시 시도
                </button>
                <button
                  type="button"
                  aria-label="안내 닫기"
                  onClick={() => setFavoriteError(null)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-red-800 hover:bg-red-100 md:h-8 md:w-8"
                >
                  ×
                </button>
              </div>
            </div>
          ) : null}

          {/* 즐겨찾기 저장 성공 토스트 */}
          {favoriteSuccessMessage &&
            !favoriteError &&
            createPortal(
              <div
                role="status"
                className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2.5 text-xs whitespace-nowrap text-white shadow-lg"
              >
                {favoriteSuccessMessage}
              </div>,
              document.body
            )}

          {/* 방문 정보 — 제목을 눌러 읽으면(음성 읽어주기) 제목만이 아니라 주소·시간·휴무일·전화를
              모두 읽는다(data-speak-text). 각 행을 누르면 그 행만 읽는다. */}
          <section aria-labelledby="place-visit-info-title" className="px-4 py-5">
            <h4
              id="place-visit-info-title"
              data-speakable="true"
              data-speak-text={visitInfoSpeech}
              tabIndex={0}
              className={`mb-3 ${sectionTitle}`}
            >
              방문 정보
            </h4>
            <dl className="space-y-2.5">
              {infoRows.map(({ label, value }) => (
                <div key={label} data-speakable className="flex gap-3">
                  <dt className={`text-steel shrink-0 ${infoLabelText}`}>{label}</dt>
                  <dd
                    className={`min-w-0 break-words ${value === "-" ? "text-stone" : "text-ink"} ${infoValueText}`}
                    data-speakable="true"
                    tabIndex={0}
                    aria-label={`${label} ${value === "-" ? "정보 없음" : toSpeechText(value)}`}
                  >
                    {value === "-" ? "정보 없음" : renderWithLineBreaks(value)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 실시간 상황(시민 제보) + 정보 제보 — DB 장소만(카카오 출처는 contentid 가 없다) */}
          {!isKakao ? (
            <div className="px-4 py-5">
              <PlaceLiveStatusSection contentId={sp.id} placeName={title} easyMode={easyMode} />
            </div>
          ) : null}

          {/* 접근성 정보 (DB 출처만) — 판단에 가장 중요해 요금보다 위에 둔다 */}
          {!isKakao && detail?.accessibility && detail.accessibility.length > 0 && (
            <div className="px-4 py-5">
              <AccessibilitySection groups={detail.accessibility} />
            </div>
          )}

          {/* 요금·장애인 할인·부가정보 */}
          {!isKakao ? (
            <div className="px-4 py-5">
              <PlaceExtraInfoSection
                contentId={sp.id}
                phone={detail?.phone ?? null}
                easyMode={easyMode}
              />
            </div>
          ) : (
            <div className="px-4 py-5">
              <p className={`text-steel bg-surface rounded-xl p-3 ${infoValueText}`}>
                다대유에 아직 등록되지 않은 장소라 할인·접근성·시민 제보 정보가 없어요. 카카오맵이나
                전화로 최신 정보를 확인해 주세요.
              </p>
            </div>
          )}

          {/* 상세 내용(overview, DB 출처) 또는 카카오맵 외부 링크(카카오 출처) */}
          {!isKakao ? (
            <section className="px-4 py-5">
              <h4 className={`mb-2 ${sectionTitle}`}>상세 내용</h4>
              <p
                className={`${easyMode ? "text-lg leading-loose" : "text-[15px] leading-relaxed"} text-slate break-keep ${overviewExpanded ? "" : "line-clamp-4"}`}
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
                  className="text-steel hover:text-ink mt-1 flex min-h-11 items-center gap-0.5 text-[13px] font-medium transition-colors md:min-h-8"
                >
                  {overviewExpanded ? "접기" : "더보기"}
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 transition-transform ${overviewExpanded ? "rotate-180" : ""}`}
                  />
                </button>
              )}
              <p className="text-stone mt-2 text-[11px]">출처: ⓒ한국관광공사</p>
            </section>
          ) : sp.placeUrl ? (
            <div className="px-4 py-5">
              <a
                href={sp.placeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border-hairline text-ink hover:bg-surface-soft flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold whitespace-nowrap transition-colors"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                카카오맵에서 보기
              </a>
            </div>
          ) : null}

          {/* 리뷰 — 카카오 출처는 DB 상세가 없어 리뷰 자체를 보여주지 않는다 */}
          {!isKakao && (
            <section className="px-4 pt-5 pb-8">
              <div className="mb-3 flex items-center gap-1.5">
                <h4
                  className={sectionTitle}
                  data-speakable="true"
                  tabIndex={0}
                  aria-label={`리뷰 ${reviewTotal}개`}
                >
                  리뷰
                </h4>
                <span className="text-steel text-sm">{reviewTotal}</span>
                <div className="ml-auto flex items-center">
                  {reviewTotal > 0 && (
                    <button
                      type="button"
                      onClick={goMoreReviews}
                      className="text-steel hover:text-ink flex min-h-11 items-center px-2 text-[13px] font-medium transition-colors md:min-h-8"
                    >
                      더보기
                    </button>
                  )}
                  {reviewsLoading || reviews.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => void goWriteReview()}
                      className="text-accent-soft-foreground hover:bg-accent-soft flex min-h-11 items-center gap-1 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors md:min-h-8"
                    >
                      <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                      리뷰 쓰기
                    </button>
                  ) : null}
                </div>
              </div>
              {reviewsLoading ? (
                <div role="status" aria-label="불러오는 중…" className="space-y-2">
                  {[0, 1].map((i) => (
                    <div key={i} className="bg-surface h-16 animate-pulse rounded-xl" />
                  ))}
                </div>
              ) : reviews.length === 0 ? (
                <div className="bg-surface-soft flex flex-col items-center gap-2 rounded-xl px-4 py-6 text-center">
                  <MessageCircle className="text-stone h-6 w-6" aria-hidden="true" />
                  <p className="text-steel text-sm">등록된 후기가 없습니다</p>
                  <button
                    type="button"
                    onClick={() => void goWriteReview()}
                    className="border-hairline bg-background text-ink hover:bg-surface-soft mt-1 flex h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold whitespace-nowrap transition-colors"
                  >
                    <PenLine className="h-3.5 w-3.5" aria-hidden="true" />첫 후기 남기기
                  </button>
                </div>
              ) : (
                <ul className="divide-hairline border-hairline divide-y rounded-xl border">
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
                        className="hover:bg-surface-soft block w-full p-3 text-left transition-colors"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-ink truncate text-sm font-semibold">{r.title}</span>
                          {r.rating != null && (
                            <div className="flex shrink-0 items-center gap-0.5">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`h-3 w-3 ${i < r.rating! ? "fill-amber-400 text-amber-400" : "text-hairline"}`}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        <p aria-hidden="true" className="text-steel text-[13px] leading-relaxed">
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
