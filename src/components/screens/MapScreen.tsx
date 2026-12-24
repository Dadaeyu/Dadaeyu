"use client";

import {
  startTransition,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  LocateFixed,
  X,
  MoreVertical,
  Palette,
  RotateCcw,
  ZoomIn,
  Check,
  Siren,
  Plus,
  Minus
} from "lucide-react";
import { useFilters } from "@/components/PlaceFilters";
import KakaoMap, { MAP_CENTER, type MapMarker } from "@/components/KakaoMap";
import EmergencyNearbyPanel from "@/components/search/EmergencyNearbyPanel";
import { Mascot } from "@/components/ui/Mascot";
import { useEmergencyNearby, isEmergencyMarkerId } from "@/hooks/useEmergencyNearby";
import { useAuth } from "@/context/AuthContext";
import { useAccessibility } from "@/context/AccessibilityContext";
import { useFilterOptions } from "@/lib/filterOptions";
import {
  buildPreferenceFilters,
  shouldAutoApplyPreferenceFilters,
  type PreferenceFilterResult
} from "@/lib/search/preferenceFilters";
import PlaceSearchSidebar, { PlaceSearchField } from "@/components/search/PlaceSearchSidebar";
import { FilterToggleSection } from "@/components/search/FilterPanel";
import {
  getCategoryColor,
  LCLSSYSTM1_COLORS,
  LCLSSYSTM1_LABELS
} from "@/lib/search/categoryColors";
import {
  resolveTrafficLightMarker,
  TRAFFIC_LIGHT_LEGEND
} from "@/lib/search/accessibilityTrafficLight";
import { usePlaceSearch } from "@/hooks/usePlaceSearch";
import { useMyLocation, type MyLocationErrorReason } from "@/hooks/useMyLocation";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";
import { getMapRenderPlaces } from "@/lib/search/mapDeepLinkState";
import { parseCourseReturnPath } from "@/lib/search/mapRouteHref";
import { openKakaoMapRoute, type RouteMode } from "@/lib/kakao/directions";
import { usePlaceRouteGuide } from "@/hooks/usePlaceRouteGuide";
import RouteOptionPicker from "@/components/search/RouteOptionPicker";
import TrafficLegend from "@/components/search/TrafficLegend";
import { useVisitNeeds } from "@/components/search/useVisitNeeds";
import { computeVisitVerdict, expandCompactAccess } from "@/lib/place/accessVerdict";
import { isEmergencyKind, type EmergencyKind } from "@/lib/search/emergencyNearby";
import {
  formatRouteDistance,
  formatRouteDuration,
  formatRouteTollFare
} from "@/lib/kakao/directions";

/** 모바일 하단 시트 스냅 — 이름만 · 50% · 55%(지도 45%) · 거의 전체 */
type MobileSheetSnap = "peek" | "half" | "default" | "full";
const MOBILE_SHEET_SNAP_ORDER: MobileSheetSnap[] = ["peek", "half", "default", "full"];
const MOBILE_SHEET_PEEK_PX = 92;
/** 스냅별 시트 높이 % (peek 은 px 전용) */
const MOBILE_SHEET_SNAP_PCT: Record<Exclude<MobileSheetSnap, "peek" | "full">, number> = {
  half: 42,
  default: 55 // 보이는 지도 ≈ 45%
};
/** 시트를 끝까지 올려도 지도 위에 떠 있는 검색창(위 12 + 높이 52 + 아래 12px)은 가리지 않는다. */
const FLOATING_SEARCH_CLEARANCE_PX = 76;

function fullSheetPercent(containerH: number): number {
  const h = Math.max(containerH, 1);
  return Math.min(92, Math.max(60, ((h - FLOATING_SEARCH_CLEARANCE_PX) / h) * 100));
}

function sheetSnapToPercent(snap: MobileSheetSnap, containerH: number): number {
  if (snap === "peek") {
    const h = Math.max(containerH, 1);
    return Math.min(92, Math.max(8, (MOBILE_SHEET_PEEK_PX / h) * 100));
  }
  if (snap === "full") return fullSheetPercent(containerH);
  return MOBILE_SHEET_SNAP_PCT[snap];
}

function nearestMobileSheetSnap(heightPct: number, containerH: number): MobileSheetSnap {
  let best: MobileSheetSnap = "default";
  let bestDist = Number.POSITIVE_INFINITY;
  for (const snap of MOBILE_SHEET_SNAP_ORDER) {
    const dist = Math.abs(sheetSnapToPercent(snap, containerH) - heightPct);
    if (dist < bestDist) {
      bestDist = dist;
      best = snap;
    }
  }
  return best;
}

// 지도 위 플로팅 컨트롤 공통 모양 — 흰 원/카드 + shadow-float, 눌림·포커스 상태 통일.
const MAP_CONTROL_SURFACE =
  "pressable bg-elevated shadow-float focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [.high-contrast_&]:border-2 [.high-contrast_&]:border-hairline";
const MAP_CONTROL_ICON_BUTTON =
  "pressable-row text-ink flex items-center justify-center focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset";
const MAP_MENU_ITEM =
  "pressable-row text-ink text-body flex min-h-12 w-full items-center justify-between px-4 py-2.5 text-left focus-visible:bg-elevated-pressed focus-visible:outline-none";
const MAP_OVERLAY_CARD = "surface-group shadow-float";

// ── 메인 컴포넌트 ─────────────────────────────────────────
// 지도 화면: 사이드바(검색/필터/목록) + KakaoMap. usePlaceSearch·useMyLocation 훅으로
// DB/카카오 검색 결과와 내 위치를 지도에 반영하고, 선택한 장소의 상세 패널을 보여준다.
export default function Map() {
  const visitNeedIds = useVisitNeeds();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTheme = searchParams.get("theme");
  // ?query= 가 정식 이름이고, 짧은 공유 링크용 ?q= 도 같은 검색어로 받는다.
  const initialQuery = (searchParams.get("query") ?? searchParams.get("q"))?.trim() ?? "";
  const initialContentId = searchParams.get("contentId");
  const mapOnly = searchParams.get("mode") === "map";
  const startRouteOnLoad = searchParams.get("route") === "1";
  // ?emergency=charger 처럼 시설 종류를 주면 그 종류만 켠 비상·편의 패널을 열고 시작한다.
  const emergencyParam = searchParams.get("emergency");
  const initialEmergencyKind = isEmergencyKind(emergencyParam) ? emergencyParam : null;
  const courseReturnPath = parseCourseReturnPath(searchParams.get("from"));
  const courseReturnPathRef = useRef(courseReturnPath);
  useLockBodyScroll();

  // 모바일(및 mapOnly) 하단 시트 — 오버레이 높이 스냅(peek / 50% / 55% / full).
  // 핸들이 시트와 같이 움직이므로 window 리스너로 드래그 추적한다.
  const [mobileSheetSnap, setMobileSheetSnap] = useState<MobileSheetSnap>("default");
  const [sheetDragPct, setSheetDragPct] = useState<number | null>(null);
  const sheetDragRef = useRef<{ startY: number; startPct: number } | null>(null);
  const sheetDragLatestPctRef = useRef(0);
  const mobileSheetSnapRef = useRef<MobileSheetSnap>("default");
  const sheetDragCleanupRef = useRef<(() => void) | null>(null);
  const mapAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mobileSheetSnapRef.current = mobileSheetSnap;
  }, [mobileSheetSnap]);

  // 드래그 중 언마운트 시 window 리스너 누수 방지
  useEffect(() => {
    return () => {
      sheetDragCleanupRef.current?.();
      sheetDragCleanupRef.current = null;
    };
  }, []);

  const resolveContainerHeight = () =>
    mapAreaRef.current?.clientHeight ||
    (typeof window !== "undefined" ? Math.max(window.innerHeight - 64, 1) : 640);

  /** CSS 변수 — peek 은 px, 그 외·드래그 중은 % (SSR 시 window 불필요) */
  const sheetHeightCss = useMemo(() => {
    if (sheetDragPct != null) return `${sheetDragPct}%`;
    if (mobileSheetSnap === "peek") return `${MOBILE_SHEET_PEEK_PX}px`;
    if (mobileSheetSnap === "full")
      return `min(92%, calc(100% - ${FLOATING_SEARCH_CLEARANCE_PX}px))`;
    return `${MOBILE_SHEET_SNAP_PCT[mobileSheetSnap]}%`;
  }, [mobileSheetSnap, sheetDragPct]);

  const handleSheetDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    // 이전 드래그가 남아 있으면 정리
    sheetDragCleanupRef.current?.();

    const containerHeight = resolveContainerHeight();
    const startPct =
      sheetDragPct != null ? sheetDragPct : sheetSnapToPercent(mobileSheetSnap, containerHeight);
    sheetDragRef.current = { startY: e.clientY, startPct };
    sheetDragLatestPctRef.current = startPct;
    setSheetDragPct(startPct);

    const onMove = (moveEvent: PointerEvent) => {
      if (!sheetDragRef.current) return;
      moveEvent.preventDefault();
      const h = resolveContainerHeight();
      const deltaPercent = ((sheetDragRef.current.startY - moveEvent.clientY) / h) * 100;
      const next = Math.min(
        fullSheetPercent(h),
        Math.max(sheetSnapToPercent("peek", h), sheetDragRef.current.startPct + deltaPercent)
      );
      sheetDragLatestPctRef.current = next;
      setSheetDragPct(next);
    };
    const finish = () => {
      const drag = sheetDragRef.current;
      sheetDragRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      sheetDragCleanupRef.current = null;
      if (!drag) {
        setSheetDragPct(null);
        return;
      }
      const h = resolveContainerHeight();
      const pct = sheetDragLatestPctRef.current;
      const moved = pct - drag.startPct;
      const currentSnap = mobileSheetSnapRef.current;
      let nextSnap: MobileSheetSnap;
      if (Math.abs(moved) < 3) {
        nextSnap = currentSnap;
      } else if (Math.abs(moved) < 10) {
        const idx = MOBILE_SHEET_SNAP_ORDER.indexOf(currentSnap);
        nextSnap =
          moved > 0
            ? MOBILE_SHEET_SNAP_ORDER[Math.min(MOBILE_SHEET_SNAP_ORDER.length - 1, idx + 1)]
            : MOBILE_SHEET_SNAP_ORDER[Math.max(0, idx - 1)];
      } else {
        nextSnap = nearestMobileSheetSnap(pct, h);
      }
      setMobileSheetSnap(nextSnap);
      setSheetDragPct(null);
    };
    sheetDragCleanupRef.current = finish;
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  };

  const handleSheetHandleDoubleClick = () => {
    setSheetDragPct(null);
    setMobileSheetSnap((prev) => (prev === "full" ? "default" : "full"));
  };

  // 지도 영역 높이만 측정하고, 시트가 가리는 픽셀은 아래에서 파생한다.
  // (effect 안에서 setMapBottomOverlayPx 를 반복 호출하면 resize/relayout 과 맞물려
  //  Maximum update depth exceeded 가 날 수 있음)
  const [mapAreaHeightPx, setMapAreaHeightPx] = useState(0);
  const [isMobileSheetLayout, setIsMobileSheetLayout] = useState(mapOnly);
  useEffect(() => {
    const measure = () => {
      const mobile = mapOnly || window.innerWidth < 768;
      setIsMobileSheetLayout((prev) => (prev === mobile ? prev : mobile));
      const h = mapAreaRef.current?.clientHeight ?? 0;
      setMapAreaHeightPx((prev) => (prev === h ? prev : h));
    };
    measure();
    window.addEventListener("resize", measure);
    const el = mapAreaRef.current;
    const ro =
      el && typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => measure()) : null;
    if (el && ro) ro.observe(el);
    return () => {
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, [mapOnly]);

  const mapBottomOverlayPx = useMemo(() => {
    if (!isMobileSheetLayout) return 0;
    const containerHeight = mapAreaHeightPx > 0 ? mapAreaHeightPx : 1;
    if (sheetDragPct != null) {
      return Math.round(containerHeight * (sheetDragPct / 100));
    }
    if (mobileSheetSnap === "peek") {
      return Math.min(MOBILE_SHEET_PEEK_PX, containerHeight);
    }
    return Math.round(
      containerHeight * (sheetSnapToPercent(mobileSheetSnap, containerHeight) / 100)
    );
  }, [isMobileSheetLayout, mapAreaHeightPx, sheetDragPct, mobileSheetSnap]);

  // 지도 오른쪽 하단 "기능 목록" 드롭다운 — 코스 상세와 동일: 초기화/내 위치/확대·축소/테마 범례.
  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  // 지도 위 떠 있는 빠른 필터의 펼친 상태(모바일) — 패널 안 필터와 따로 둔다.
  const [floatingFilterOpen, setFloatingFilterOpen] = useState(false);
  const mapMenuRef = useRef<HTMLDivElement>(null);
  // 전체 화면을 덮는 배경 버튼 대신 document 클릭을 직접 듣고 메뉴 영역 바깥인지만 판정한다 —
  // 그래야 드롭다운이 열려 있어도 지도 위 마우스휠/터치가 그대로 지도에 전달돼 확대·축소가 된다.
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
  const [trafficLightMode, setTrafficLightMode] = useState(false);
  const [showZoomControl, setShowZoomControl] = useState(true);
  // 앱 플로팅 확대/축소 버튼 → KakaoMap 트리거(카카오 기본 줌 슬라이더 대신 같은 모양의 버튼 묶음을 쓴다)
  const [zoomInTrigger, setZoomInTrigger] = useState(0);
  const [zoomOutTrigger, setZoomOutTrigger] = useState(0);
  // "초기화" 메뉴 항목용 — 값을 바꿀 때마다 resetViewTrigger 가 달라져서 지도가 대전 전체 화면으로 되돌아간다.
  const [mapManualResetTrigger, setMapManualResetTrigger] = useState(0);

  const { filters, setFilters, set, toggleList, reset, activeCount } = useFilters({
    themes: initialTheme ? [initialTheme] : []
  });

  // ── 저장된 내 설정(접근성 니즈·선호 테마)을 지도 필터에 자동 적용 ──
  // 회원가입·마이페이지에서 고른 값을 지도에 들어올 때 한 번 필터로 켠다. 검색어·테마·장소
  // 딥링크로 들어왔거나, 그 전에 사용자가 필터를 이미 만졌으면 덮어쓰지 않는다.
  // (effect 안 setState 대신, 렌더 중 "아직 판단 전"일 때 한 번만 상태를 정하는 패턴)
  const { user, preferences } = useAuth();
  const { easyMode, fontScale } = useAccessibility();
  const filterOptions = useFilterOptions();
  const [preferenceApply, setPreferenceApply] = useState<
    | { status: "pending" }
    | { status: "skipped" }
    | { status: "applied"; result: PreferenceFilterResult; dismissed: boolean }
  >({ status: "pending" });
  if (
    preferenceApply.status === "pending" &&
    user &&
    preferences &&
    filterOptions.accessibility.length + filterOptions.themes.length > 0
  ) {
    const result = buildPreferenceFilters({
      accessibilityNeeds: preferences.accessibility_needs,
      themePreferences: preferences.theme_preferences,
      accessibilityOptions: filterOptions.accessibility,
      themeOptions: filterOptions.themes
    });
    const hasDeepLink = Boolean(
      initialTheme || initialQuery || initialContentId || startRouteOnLoad
    );
    if (
      activeCount === 0 &&
      shouldAutoApplyPreferenceFilters({ hasDeepLink, alreadyApplied: false, result })
    ) {
      setFilters((prev) => ({
        ...prev,
        accessibility: result.accessibility,
        themes: result.themes
      }));
      setPreferenceApply({ status: "applied", result, dismissed: false });
    } else {
      setPreferenceApply({ status: "skipped" });
    }
  }
  const undoPreferenceFilters = () => {
    if (preferenceApply.status !== "applied") return;
    const { result } = preferenceApply;
    setFilters((prev) => ({
      ...prev,
      accessibility: prev.accessibility.filter((code) => !result.accessibility.includes(code)),
      themes: prev.themes.filter((code) => !result.themes.includes(code))
    }));
    setPreferenceApply({ ...preferenceApply, dismissed: true });
  };
  const preferenceNotice =
    preferenceApply.status === "applied" &&
    !preferenceApply.dismissed &&
    // 필터 "초기화" 등으로 적용한 값이 모두 빠졌으면 안내도 숨긴다.
    (preferenceApply.result.accessibility.some((code) => filters.accessibility.includes(code)) ||
      preferenceApply.result.themes.some((code) => filters.themes.includes(code)))
      ? [
          preferenceApply.result.accessibility
            .map((code) => filterOptions.accessibility.find((o) => o.code === code)?.name ?? code)
            .join("·"),
          preferenceApply.result.themes
            .map((code) => filterOptions.themes.find((o) => o.code === code)?.name ?? code)
            .join("·")
        ]
      : null;

  const {
    keyword,
    setKeyword,
    searchPlaces,
    searchDetailId,
    setSearchDetailId,
    searchDetail,
    isSearching,
    areaCodes,
    dongOptions,
    likedIds,
    refreshLiked,
    tourismDetail,
    isLoadingDetail,
    handleSearch,
    focusPlaceById,
    focusedPlace,
    topRatedPlaces,
    isLoadingTopRated,
    hasActiveFilter,
    mapResetTrigger,
    searchPage,
    setSearchPage,
    searchTotal,
    searchResultCount
  } = usePlaceSearch({
    accessibility: filters.accessibility,
    gu: filters.gu,
    dong: filters.dong,
    favoritesOnly: filters.favoritesOnly,
    headcount: filters.headcount,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    themes: filters.themes,
    minRating: filters.minRating,
    initialKeyword: initialQuery
  });

  // 현재 열려 있는 장소 상세 id. URL(?contentId=) 동기화 시, 이미 보고 있는 장소면
  // focusPlaceById 를 다시 호출(=재조회)하지 않으려고 ref 로도 들고 있는다.
  const selectedDetailIdRef = useRef<string | null>(null);
  useEffect(() => {
    selectedDetailIdRef.current = searchDetailId;
  }, [searchDetailId]);

  useEffect(() => {
    if (initialContentId && initialContentId !== selectedDetailIdRef.current) {
      focusPlaceById(initialContentId);
    }
  }, [focusPlaceById, initialContentId]);

  // 열려 있는 장소 상세를 URL(?contentId=)에 반영한다. 리뷰·글쓰기 등 다른 화면에 갔다가
  // 브라우저/페이지 내 뒤로가기로 지도에 돌아왔을 때 보던 장소가 그대로 열리도록.
  const initialContentIdRef = useRef(initialContentId);
  const consumedInitialContentIdRef = useRef(false);
  useEffect(() => {
    // 딥링크(?contentId=)로 들어온 경우, 그 장소가 처음 열릴 때까지는 URL 을 건드리지 않는다.
    if (!consumedInitialContentIdRef.current) {
      if (initialContentIdRef.current && searchDetailId !== initialContentIdRef.current) return;
      consumedInitialContentIdRef.current = true;
    }
    const params = new URLSearchParams(searchParams.toString());
    if (searchDetailId) {
      if (params.get("contentId") === searchDetailId) return;
      params.set("contentId", searchDetailId);
    } else {
      if (!params.has("contentId")) return;
      params.delete("contentId");
    }
    const qs = params.toString();
    router.replace(qs ? `/map?${qs}` : "/map", { scroll: false });
  }, [searchDetailId, searchParams, router]);

  const {
    location: myLocation,
    status: myLocationStatus,
    errorReason: myLocationError,
    start: startMyLocation,
    reset: resetMyLocation,
    focusTrigger: focusMyLocationTrigger,
    resetTrigger: myLocationResetTrigger
  } = useMyLocation();

  const [locationToastDismissed, setLocationToastDismissed] = useState(false);
  const locationErrorCopy =
    myLocationStatus === "error" ? getMyLocationErrorCopy(myLocationError) : null;
  const showLocationErrorToast = Boolean(locationErrorCopy) && !locationToastDismissed;

  useEffect(() => {
    if (myLocationStatus !== "error") return;
    const timer = window.setTimeout(() => setLocationToastDismissed(true), 5000);
    return () => window.clearTimeout(timer);
  }, [myLocationStatus, myLocationError]);

  const handleStartMyLocation = () => {
    setLocationToastDismissed(false);
    startMyLocation();
  };

  // 내 위치 버튼 토글: 켜져 있으면 끄면서 대전 전체 화면으로, 꺼져 있으면 내 위치를 조회한다.
  // 모바일에서는 시트 55%(지도 45%)로 맞춘 뒤 위치를 잡아, 보이는 지도 중앙에 오도록 한다.
  const handleLocateClick = () => {
    setMapMenuOpen(false); // 드롭다운("지도 기능 목록")에서 눌렀을 수 있어, 안내가 가려지지 않게 닫는다
    if (myLocationStatus === "active") {
      resetMyLocation();
    } else {
      setSheetDragPct(null);
      setMobileSheetSnap("default");
      handleStartMyLocation();
    }
  };

  const expandRouteSheet = () => {
    setSheetDragPct(null);
    setMobileSheetSnap((snap) => (snap === "peek" ? "half" : snap));
  };

  const {
    routePath,
    routeGuide,
    routeStops,
    routeOrigin,
    routeOriginPhase,
    selectedRouteId,
    handleBeginRoute,
    handlePickOrigin,
    handleChangeOrigin,
    handleDismissRoute,
    handleStartRoute,
    clearRouteGuide,
    setRouteOriginPhase
  } = usePlaceRouteGuide({ onExpandSheet: expandRouteSheet });

  // 코스에서 "경로안내"로 들어온 경우(?route=1): 그 장소 상세가 열리면 한 번만 출발지 검색을 연다.
  // effect 안 setState 대신 렌더 중 1회 상태 조정으로 처리한다.
  const [pendingRouteOnLoad, setPendingRouteOnLoad] = useState(startRouteOnLoad);
  if (
    pendingRouteOnLoad &&
    searchDetail &&
    (!initialContentId || searchDetail.id === initialContentId)
  ) {
    setPendingRouteOnLoad(false);
    setSheetDragPct(null);
    setMobileSheetSnap((snap) => (snap === "peek" ? "half" : snap));
    setRouteOriginPhase("searching");
  }

  const startPlaceRoute = (mode: RouteMode) => {
    if (!searchDetail) return;
    void handleStartRoute(mode, {
      lat: searchDetail.lat,
      lng: searchDetail.lng,
      name: searchDetail.name
    });
  };

  // ── 비상시 주변시설 (병원·약국·관광안내소) ──
  const emergency = useEmergencyNearby();
  const mapCenterRef = useRef<{ lat: number; lng: number }>(MAP_CENTER);
  const openEmergency = () => {
    setMapMenuOpen(false);
    if (emergency.open) {
      emergency.close();
      return;
    }
    // 모바일은 시트를 내려 지도 위 비상 패널(목록·119)이 충분히 보이게 한다.
    if (isMobileSheetLayout) {
      setSheetDragPct(null);
      setMobileSheetSnap("peek");
    }
    emergency.openAt(mapCenterRef.current);
  };

  // 장소 페이지의 "주변 충전기 보기"처럼 링크로 들어온 경우 — 장소가 있으면 그 장소가 열린 뒤 그 주변을 찾는다.
  const consumedEmergencyParamRef = useRef(false);
  const openEmergencyFromLink = useEffectEvent((kind: EmergencyKind) => {
    const center = initialContentId ? searchDetail : MAP_CENTER;
    if (!center) return;
    consumedEmergencyParamRef.current = true;
    // 첫 렌더에서는 모바일 여부가 아직 정해지지 않았을 수 있어 조건 없이 내린다(데스크톱에는 영향 없음).
    setMobileSheetSnap("peek");
    emergency.openAt({ lat: center.lat, lng: center.lng }, [kind]);
  });
  useEffect(() => {
    if (!initialEmergencyKind || consumedEmergencyParamRef.current) return;
    openEmergencyFromLink(initialEmergencyKind);
  }, [initialEmergencyKind, searchDetailId, searchDetail]);

  const activeFilterCount = activeCount;
  const resetFilters = () => {
    reset();
  };

  const selectPlace = (id: string) => {
    if (id === "route-origin") return;
    if (isEmergencyMarkerId(id)) {
      emergency.setSelectedId(id);
      return;
    }
    if (initialContentId && id !== initialContentId && courseReturnPathRef.current) {
      courseReturnPathRef.current = null;
    }
    clearRouteGuide();
    setRouteOriginPhase("idle");
    setSearchDetailId(id);
    // 이름만 보이는 상태면 장소 상세를 볼 수 있게 기본 비율로 펼친다.
    setSheetDragPct(null);
    setMobileSheetSnap((snap) => (snap === "peek" ? "default" : snap));
  };

  // 목록에서 고르면 전환(transition) 안에서 바꿔, 결과 썸네일이 상세 대표 이미지로 이어지는
  // 공유 요소 모프(ViewTransition name=place-<id>)가 일어나게 한다. 지원하지 않는 브라우저는 그냥 바뀐다.
  const selectPlaceFromList = (id: string) => {
    startTransition(() => selectPlace(id));
  };

  const closePlaceDetail = () => {
    emergency.setSelectedId(null);
    clearRouteGuide();
    setRouteOriginPhase("idle");
    setSearchDetailId(null);
  };

  const backFromDetail = () => {
    const returnTo = courseReturnPathRef.current;
    if (returnTo) {
      router.push(returnTo);
      return;
    }
    closePlaceDetail();
  };

  // 필터/검색을 아무것도 안 켰을 때만 핫플레이스를 기본으로 보여준다.
  // 필터를 켰는데 결과가 0개면(searchPlaces=[]) 그대로 빈 목록으로 둬서 "결과 없음"이 보이게 한다.
  const displayPlaces = getMapRenderPlaces({
    focusedPlace,
    hasActiveFilter,
    searchPlaces,
    topRatedPlaces
  });
  const markerPlaces = displayPlaces;

  // 검색(또는 핫플레이스 최초 로딩)이 끝났는데 결과가 0개면 지도 가운데에 안내를 띄우고,
  // 몇 초 뒤 스스로 사라지게 한다. 같은 조건이 또 발생해도(연속으로 빈 검색을 해도) 검색이
  // "끝나는 시점"마다 다시 뜨도록, isSearching이 true→false로 바뀌는 순간만 타이머를 새로 건다.
  const showLoading = isSearching || (!hasActiveFilter && isLoadingTopRated);
  const [noResultsDismissed, setNoResultsDismissed] = useState(true);
  const wasSearchingRef = useRef(showLoading);
  useEffect(() => {
    const justFinished = wasSearchingRef.current && !showLoading;
    wasSearchingRef.current = showLoading;
    if (!justFinished) return undefined;
    if (!(hasActiveFilter && displayPlaces.length === 0)) return undefined;
    queueMicrotask(() => setNoResultsDismissed(false));
    const t = window.setTimeout(() => setNoResultsDismissed(true), 2000);
    return () => window.clearTimeout(t);
  }, [showLoading, hasActiveFilter, displayPlaces.length]);
  const showNoResults =
    !noResultsDismissed && !showLoading && hasActiveFilter && displayPlaces.length === 0;

  // 모바일은 하단 시트가 지도 아래쪽을 가리므로, "보이는 지도" 영역(시트 위쪽)의 세로
  // 중앙을 top으로 계산한다. 데스크톱은 overlay가 0이라 전체 영역의 중앙이 된다.
  // 시트를 거의 끝까지 올려 보이는 지도가 좁아지면 하단 플로팅 버튼 줄(병원·약국/내 위치/⋮)이
  // 시트 위 헤더 쪽으로 밀려 겹치므로 숨긴다.
  // 지도 위 빠른 필터 카드를 펼친 동안(모바일)에는 그 카드와 겹치는 지도 버튼들을 잠시 숨긴다.
  const floatingFilterCovering = isMobileSheetLayout && floatingFilterOpen && !searchDetail;

  // 지도 위에 떠 있는 검색창·빠른 필터(모바일·mapOnly). 데스크톱은 왼쪽 패널 안에 같은 입력창이 있다.
  const floatingHeaderClass = mapOnly ? "" : "md:hidden";
  // 빠른 필터 줄은 목록을 보고 있을 때만 — 장소 상세·시트를 끝까지 올린 상태에서는 숨긴다.
  const showFloatingChips = !searchDetail && mobileSheetSnap !== "full";
  // 지도 위쪽 오버레이(확대·축소, 범례, 비상시 패널)는 떠 있는 검색창·칩 아래에서 시작한다.
  const overlayTopClass = `${showFloatingChips ? "top-[7.5rem]" : "top-[4.75rem]"} ${mapOnly ? "" : "md:top-3"}`;
  // 확대·축소 묶음(위)과 하단 버튼 줄(내 위치·⋮)이 보이는 지도 높이 안에 둘 다 들어가지 않으면
  // (작은 화면·글자 확대·시트를 많이 올린 상태) 확대·축소를 잠시 숨겨 겹치지 않게 한다. 핀치 확대는 그대로.
  // 버튼 크기(h-11)·위치(top-[7.5rem])가 rem 이라 글자 확대에 따라 같이 커지므로 rem 으로 계산한다.
  const remPx = 16 * (fontScale / 100);
  const visibleMapPx = mapAreaHeightPx - mapBottomOverlayPx;
  const overlayTopPx = (showFloatingChips ? 7.5 : 4.75) * remPx;
  // 모바일에서는 떠 있는 검색창·필터 칩 아래쪽 영역의 중앙에 오도록 최소 top을 보장한다.
  const minOverlayCenterTop = isMobileSheetLayout ? overlayTopPx + 28 : 0;
  const overlayCenterTop =
    mapAreaHeightPx > 0
      ? Math.max(minOverlayCenterTop, (mapAreaHeightPx - mapBottomOverlayPx) / 2)
      : undefined;
  const floatingRowPx = 6 * remPx; // 내 위치(44) + 간격(8) + ⋮(44)
  const showFloatingRow =
    !floatingFilterCovering &&
    (!isMobileSheetLayout ||
      mapAreaHeightPx === 0 ||
      visibleMapPx >= Math.max(250, overlayTopPx + floatingRowPx + 20));
  const zoomFits =
    !isMobileSheetLayout ||
    mapAreaHeightPx === 0 ||
    overlayTopPx + 5.5 * remPx + 9 <= visibleMapPx - 12 - (showFloatingRow ? floatingRowPx : 0);
  // 비상 패널에 남는 높이가 글자 크기에 비해 낮으면(글자 확대·작은 화면) 119·목록이 보이지 않으므로,
  // 그때는 검색창과 하단 시트 위까지 덮어 넓게 연다.
  const emergencyPanelSpacePx =
    mapAreaHeightPx - mapBottomOverlayPx - 24 - (isMobileSheetLayout ? overlayTopPx : 0);
  const emergencyCoversMap =
    isMobileSheetLayout && mapAreaHeightPx > 0 && emergencyPanelSpacePx < 17 * remPx;
  const submitFloatingSearch = (kw: string) => {
    setSheetDragPct(null);
    setMobileSheetSnap((snap) => (snap === "peek" ? "default" : snap));
    handleSearch(kw);
  };

  return (
    <div
      // 모바일은 하단 고정 네비게이션(MobileNav)이 이 영역 위에 겹쳐 그려지므로, 그만큼
      // (main의 원래 pb-24 여유와 동일한 6rem) 높이에서 더 빼야 시트 맨 아래 내용이 네비게이션에
      // 가려지지 않는다. 데스크톱은 네비게이션이 없어(md:hidden) 뺄 필요가 없다.
      className="bg-canvas relative -mx-4 -mt-3 -mb-24 flex h-[calc(100dvh-7.25rem-env(safe-area-inset-bottom))] overflow-hidden md:-mx-6 md:-mt-6 md:h-[calc(100dvh-4rem)]"
    >
      {/* ── 지도 위 떠 있는 검색창 (카카오맵/네이버지도 모바일과 같은 자리) ── */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 z-[45] px-3 pt-3 ${floatingHeaderClass}`}
      >
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <PlaceSearchField
              keyword={keyword}
              setKeyword={setKeyword}
              onSearch={submitFloatingSearch}
              variant="floating"
            />
          </div>
          {/* 글자를 크게 쓰거나 시트를 올려 지도 위 버튼 줄이 들어갈 자리가 없어도 비상 버튼은 남긴다. */}
          {isMobileSheetLayout && !emergency.open && !showFloatingRow ? (
            <button
              type="button"
              onClick={openEmergency}
              aria-label="비상·충전·화장실"
              className={`${MAP_CONTROL_SURFACE} flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full`}
            >
              <Siren className="h-6 w-6 text-red-600 dark:text-red-300" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
      {showFloatingChips ? (
        <div
          className={`pointer-events-none absolute inset-x-0 top-[4.25rem] z-[35] ${floatingHeaderClass}`}
        >
          <FilterToggleSection
            filters={filters}
            set={set}
            toggleList={toggleList}
            guOptions={areaCodes.map((a) => a.name)}
            dongOptions={dongOptions}
            activeCount={activeFilterCount}
            onReset={resetFilters}
            open={floatingFilterOpen}
            onOpenChange={setFloatingFilterOpen}
            variant="floating"
          />
        </div>
      ) : null}

      {/* ── 검색 패널 — 데스크톱은 왼쪽 400px 패널, 모바일(및 mapOnly)은 드래그 가능한 하단 시트.
          검색 목록 ↔ 상세 전환도 PlaceSearchSidebar 가 내부에서 처리한다. ── */}
      <aside
        className={
          mapOnly
            ? "bg-elevated shadow-sheet absolute inset-x-0 bottom-0 z-30 flex h-[var(--sheet-h)] shrink-0 flex-col overflow-hidden rounded-t-3xl"
            : "bg-elevated shadow-sheet absolute inset-x-0 bottom-0 z-30 flex h-[var(--sheet-h)] shrink-0 flex-col overflow-hidden rounded-t-3xl md:static md:inset-auto md:z-10 md:flex md:h-auto md:w-[25rem] md:rounded-none md:shadow-[1px_0_0_var(--color-hairline-soft)]"
        }
        style={{ "--sheet-h": sheetHeightCss } as CSSProperties}
      >
        {/* 하단 시트 핸들 — 드래그 후 peek/50%/55%/full 스냅. mapOnly 는 항상, 일반 모드는 모바일만. */}
        <div
          role="slider"
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={3}
          aria-valuenow={MOBILE_SHEET_SNAP_ORDER.indexOf(mobileSheetSnap)}
          aria-valuetext={
            mobileSheetSnap === "peek"
              ? "장소 이름만"
              : mobileSheetSnap === "half"
                ? "절반"
                : mobileSheetSnap === "full"
                  ? "거의 전체"
                  : "기본(지도 45%)"
          }
          aria-label="검색·장소 정보 창 높이 조절"
          className={`h-6 shrink-0 touch-none items-center justify-center pt-1 active:cursor-grabbing ${mapOnly ? "flex" : "flex md:hidden"} focus-visible:ring-ring cursor-grab focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset`}
          onPointerDown={handleSheetDragStart}
          onDoubleClick={handleSheetHandleDoubleClick}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") {
              e.preventDefault();
              const idx = MOBILE_SHEET_SNAP_ORDER.indexOf(mobileSheetSnap);
              setMobileSheetSnap(
                MOBILE_SHEET_SNAP_ORDER[Math.min(MOBILE_SHEET_SNAP_ORDER.length - 1, idx + 1)]
              );
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              const idx = MOBILE_SHEET_SNAP_ORDER.indexOf(mobileSheetSnap);
              setMobileSheetSnap(MOBILE_SHEET_SNAP_ORDER[Math.max(0, idx - 1)]);
            }
          }}
        >
          <span className="bg-hairline h-[5px] w-9 rounded-full" aria-hidden />
        </div>
        {preferenceNotice && !searchDetail ? (
          <div
            role="status"
            className="bg-accent-soft mx-4 mt-2 mb-1 flex shrink-0 items-center gap-1 rounded-2xl py-1 pr-1 pl-4 md:mt-4"
          >
            <p
              className={`text-accent-soft-foreground min-w-0 flex-1 font-medium break-keep ${easyMode ? "text-body" : "text-label"}`}
            >
              내 설정 적용됨
              {preferenceNotice[0] ? ` · ${preferenceNotice[0]}` : ""}
              {preferenceNotice[1] ? ` · ${preferenceNotice[1]}` : ""}
            </p>
            <button
              type="button"
              onClick={undoPreferenceFilters}
              className="pressable text-accent-soft-foreground text-label min-h-11 shrink-0 rounded-xl px-2.5 font-bold"
            >
              해제
            </button>
            <button
              type="button"
              aria-label="안내 닫기"
              onClick={() =>
                preferenceApply.status === "applied" &&
                setPreferenceApply({ ...preferenceApply, dismissed: true })
              }
              className="text-accent-soft-foreground flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <PlaceSearchSidebar
            keyword={keyword}
            setKeyword={setKeyword}
            onSearch={handleSearch}
            isSearching={isSearching}
            filters={filters}
            set={set}
            toggleList={toggleList}
            guOptions={areaCodes.map((a) => a.name)}
            dongOptions={dongOptions}
            activeCount={activeFilterCount}
            onResetFilters={resetFilters}
            places={displayPlaces}
            searchCount={searchPlaces.length}
            hasActiveFilter={hasActiveFilter}
            isLoadingTopRated={isLoadingTopRated}
            onSelectPlace={selectPlaceFromList}
            searchPage={searchPage}
            searchTotal={searchTotal}
            searchResultCount={searchResultCount}
            onSearchPageChange={setSearchPage}
            searchDetail={searchDetail}
            tourismDetail={tourismDetail}
            isLoadingDetail={isLoadingDetail}
            onBackFromDetail={backFromDetail}
            onLikeChange={refreshLiked}
            onStartRoute={startPlaceRoute}
            onBeginRoute={handleBeginRoute}
            routeOrigin={routeOrigin}
            routeOriginPhase={routeOriginPhase}
            onPickOrigin={handlePickOrigin}
            onChangeOrigin={handleChangeOrigin}
            onDismissRoute={handleDismissRoute}
            routeGuide={routeGuide}
            hideInlineStatus
            searchHeader={mapOnly ? "none" : "desktop"}
          />
        </div>
      </aside>

      {/* ── MAP AREA ── */}
      <div ref={mapAreaRef} className="relative flex-1 overflow-hidden">
        <KakaoMap
          markers={[
            ...markerPlaces.map((sp): MapMarker => {
              if (sp.source === "kakao") {
                // 눈물방울 핀(카카오 옐로우 배경 + 파란 중앙 점)으로 카카오 검색 결과임을 표시.
                return {
                  id: sp.id,
                  lat: sp.lat,
                  lng: sp.lng,
                  color: "#FEE500",
                  borderColor: "#2563EB",
                  shape: "teardrop",
                  title: sp.name
                };
              }
              if (filters.favoritesOnly && likedIds.has(sp.id)) {
                return {
                  id: sp.id,
                  lat: sp.lat,
                  lng: sp.lng,
                  color: "#ef4444",
                  shape: "heart",
                  title: `즐겨찾기 ${sp.name}`
                };
              }
              if (trafficLightMode) {
                const level = sp.access
                  ? computeVisitVerdict(expandCompactAccess(sp.access), visitNeedIds).level
                  : null;
                const tl = resolveTrafficLightMarker(level);
                const toneWord =
                  tl.tone === "safe"
                    ? "조건 확인됨"
                    : tl.tone === "caution"
                      ? "확인 필요"
                      : "정보 미확인";
                return {
                  id: sp.id,
                  lat: sp.lat,
                  lng: sp.lng,
                  color: tl.color,
                  label: tl.label,
                  title: `${sp.name}, ${toneWord}`
                };
              }
              // 추천 장소(로그인 + 접근성/선호테마 매칭)는 핀 안에 별 표시로 통일한다.
              // 매칭 이유(접근성/선호테마) 구분은 목록의 텍스트 배지에서만 보여준다.
              const matchLabel = sp.matchedAccessibility || sp.matchedTheme ? "★" : undefined;
              return {
                id: sp.id,
                lat: sp.lat,
                lng: sp.lng,
                color: getCategoryColor(sp.categoryCode),
                label: matchLabel,
                title: matchLabel ? `추천 장소 ${sp.name}` : sp.name
              };
            }),
            ...emergency.markers,
            ...(routeOrigin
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
          ]}
          selectedId={emergency.selectedId ?? searchDetailId}
          onSelect={(id) => selectPlace(id)}
          onCenterChange={(center) => {
            mapCenterRef.current = center;
          }}
          onDeselect={closePlaceDetail}
          myLocation={myLocation}
          focusMyLocationTrigger={focusMyLocationTrigger}
          resetViewTrigger={myLocationResetTrigger + mapManualResetTrigger}
          autoResetViewTrigger={mapResetTrigger}
          showZoomControl={false}
          zoomInTrigger={zoomInTrigger}
          zoomOutTrigger={zoomOutTrigger}
          path={routePath}
          fitPathKey={
            routeGuide && !routeGuide.loading
              ? `${routeGuide.mode}-${routeGuide.distanceM ?? "x"}-${selectedRouteId}-${routePath.length}`
              : null
          }
          pathSummary={
            routeGuide &&
            !routeGuide.loading &&
            routeGuide.distanceM != null &&
            routeGuide.durationSec != null
              ? {
                  distanceM: routeGuide.distanceM,
                  durationSec: routeGuide.durationSec,
                  tollFare: routeGuide.tollFare ?? 0
                }
              : null
          }
          bottomOverlayPx={mapBottomOverlayPx}
        />

        {/* 비상시 주변시설 — 지도 왼쪽 위. 목록·전화·119 를 핀과 함께 보여준다. */}
        {emergency.open ? (
          <div
            className={`absolute left-3 flex flex-col ${emergencyCoversMap ? "top-3 z-[62]" : `z-[59] ${overlayTopClass}`}`}
            // 모바일 하단 시트 위(보이는 지도 영역) 안에서만 펼쳐지게 높이를 제한한다.
            style={
              mapAreaHeightPx > 0
                ? {
                    maxHeight: emergencyCoversMap
                      ? mapAreaHeightPx - 24
                      : Math.max(160, emergencyPanelSpacePx)
                  }
                : undefined
            }
          >
            <EmergencyNearbyPanel
              search={emergency.search}
              kinds={emergency.kinds}
              places={emergency.visiblePlaces}
              selectedPlace={emergency.selectedPlace}
              onlyOpen={emergency.onlyOpen}
              closedCount={emergency.closedCount}
              easyMode={easyMode}
              onToggleKind={emergency.toggleKind}
              onToggleOnlyOpen={emergency.toggleOnlyOpen}
              onSelect={(id) => emergency.setSelectedId(id)}
              onSearchHere={() => emergency.searchAt(mapCenterRef.current)}
              onClose={emergency.close}
            />
          </div>
        ) : null}

        {routeGuide && !searchDetail ? (
          <div
            className={`${MAP_OVERLAY_CARD} absolute left-3 z-20 w-[min(20rem,calc(100%-1.5rem))] p-4`}
            style={{ bottom: mapBottomOverlayPx + 68 }}
          >
            <p className="text-steel text-label">
              {routeGuide.mode === "walk" ? "도보" : "자동차"} 경로
              {routeGuide.loading ? " 불러오는 중…" : ""}
            </p>
            {routeGuide.distanceM != null && routeGuide.durationSec != null ? (
              <p className="text-ink text-title tabular mt-0.5">
                {formatRouteDuration(routeGuide.durationSec)}
                <span className="text-steel text-label ml-2">
                  {formatRouteDistance(routeGuide.distanceM)}
                  {routeGuide.tollFare != null && routeGuide.tollFare > 0
                    ? ` · ${formatRouteTollFare(routeGuide.tollFare)}`
                    : ""}
                </span>
              </p>
            ) : null}
            {routeGuide.mode === "car" &&
            routeGuide.routeOptions &&
            routeGuide.routeOptions.length > 1 &&
            routeGuide.onSelectRoute ? (
              <div className="mt-2">
                <RouteOptionPicker
                  options={routeGuide.routeOptions}
                  selectedId={routeGuide.selectedRouteId ?? "0"}
                  onSelect={routeGuide.onSelectRoute}
                  disabled={routeGuide.loading}
                />
              </div>
            ) : null}
            {routeGuide.showTrafficLegend ? (
              <div className="mt-2">
                <TrafficLegend />
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => routeStops && openKakaoMapRoute(routeStops, routeGuide.mode)}
              className="pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-ring text-subheading mt-3 flex h-12 w-full items-center justify-center rounded-2xl whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
            >
              카카오맵에서 안내 시작
            </button>
          </div>
        ) : null}
        {showLocationErrorToast && locationErrorCopy ? (
          <div
            id="map-location-error"
            role="alert"
            // z-[62]: 지도 기능 드롭다운(z-[61], "내 위치"를 그 메뉴 안에서 누르면 메뉴가 열린
            // 채로 남는다)보다 위에 떠야 안내가 메뉴에 가려지지 않는다.
            className={`${MAP_OVERLAY_CARD} absolute top-1/2 left-1/2 z-[62] w-[min(17rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 p-4`}
            style={overlayCenterTop != null ? { top: overlayCenterTop } : undefined}
          >
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-ink text-subheading">{locationErrorCopy.title}</p>
                <p className="text-steel text-label mt-1">{locationErrorCopy.help}</p>
              </div>
              <button
                type="button"
                onClick={() => setLocationToastDismissed(true)}
                className="text-steel hover:bg-surface -mt-2 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                aria-label="안내 닫기"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {/* 검색 중 로딩 — 지도 가운데. 지도/목록 조작을 막지 않도록 클릭은 통과시킨다. */}
        {showLoading ? (
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 z-[58] -translate-x-1/2 -translate-y-1/2"
            style={overlayCenterTop != null ? { top: overlayCenterTop } : undefined}
          >
            <div className="bg-elevated shadow-float flex items-center gap-2 rounded-full px-4 py-2.5">
              <span className="border-hairline border-t-accent h-4 w-4 animate-spin rounded-full border-2" />
              <span className="text-ink text-label font-semibold whitespace-nowrap">
                {hasActiveFilter ? "검색 중..." : "불러오는 중..."}
              </span>
            </div>
          </div>
        ) : null}

        {/* 검색 결과 없음 — 지도 가운데에 떴다가 몇 초 뒤 스스로 사라진다(noResultsDismissed). */}
        {showNoResults ? (
          <div
            role="status"
            className="pointer-events-none absolute top-1/2 left-1/2 z-[58] w-[min(16rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2"
            style={overlayCenterTop != null ? { top: overlayCenterTop } : undefined}
          >
            <div
              className={`${MAP_OVERLAY_CARD} flex flex-col items-center gap-1 px-5 py-4 text-center`}
            >
              <Mascot size={56} />
              <p className="text-ink text-subheading">검색된 장소가 없어요</p>
              <p className="text-steel text-label">검색어나 필터를 바꿔 보세요</p>
            </div>
          </div>
        ) : null}

        {/* ── 플로팅 지도 컨트롤 — 모두 같은 크기(44px)·흰 배경·hairline·그림자로 통일한다.
              오른쪽 위: 확대/축소 묶음(카카오 기본 슬라이더 대신). 아래쪽: 왼쪽 "주변 병원·약국",
              오른쪽 세로로 "내 위치" + "지도 기능 목록(⋮)"(메뉴는 그 왼쪽으로 열린다). 모바일(및 mapOnly)은 하단 시트가 가리는 높이
              (mapBottomOverlayPx)만큼 띄워 시트 바로 위에 오게 하고, 데스크톱은 overlay가 0이다. ── */}
        {showZoomControl && zoomFits && !floatingFilterCovering ? (
          <div
            role="group"
            aria-label="지도 확대·축소"
            className={`bg-elevated shadow-float [.high-contrast_&]:border-hairline absolute right-3 z-20 flex w-11 flex-col overflow-hidden rounded-2xl [.high-contrast_&]:border-2 ${overlayTopClass}`}
          >
            <button
              type="button"
              onClick={() => setZoomInTrigger((n) => n + 1)}
              aria-label="지도 확대"
              className={`${MAP_CONTROL_ICON_BUTTON} h-11 w-11`}
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="bg-hairline-soft mx-2.5 h-px" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setZoomOutTrigger((n) => n + 1)}
              aria-label="지도 축소"
              className={`${MAP_CONTROL_ICON_BUTTON} h-11 w-11`}
            >
              <Minus className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* 신호등 무장애 지도 원탭 토글 & 범례 — 내 조건에 맞춰 핀 색상을 초록/노랑/회색으로 즉시 전환.
              왼쪽 위(비상시 주변시설 패널과 같은 자리)라 그 패널이 열려 있으면 숨긴다. */}
        {!emergency.open && !floatingFilterCovering ? (
          <div
            className={`absolute left-3 z-20 flex flex-col items-start gap-1.5 ${overlayTopClass}`}
          >
            <button
              type="button"
              onClick={() => setTrafficLightMode((v) => !v)}
              aria-pressed={trafficLightMode}
              className={`pressable shadow-float focus-visible:ring-ring [.high-contrast_&]:border-hairline text-label inline-flex h-11 items-center gap-2 rounded-full px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none [.high-contrast_&]:border-2 ${
                trafficLightMode ? "bg-accent text-accent-foreground" : "bg-elevated text-ink"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${trafficLightMode ? "bg-white" : "bg-accent"}`}
                aria-hidden="true"
              />
              신호등 지도 {trafficLightMode ? "켜짐" : "꺼짐"}
            </button>
            {trafficLightMode ? (
              <div
                className={`${MAP_OVERLAY_CARD} text-caption flex items-center gap-2.5 rounded-full px-3 py-2 font-semibold`}
              >
                {TRAFFIC_LIGHT_LEGEND.map((item) => (
                  <span key={item.tone} className="text-ink inline-flex items-center gap-1">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: item.color }}
                      aria-hidden="true"
                    />
                    {item.label}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* 테마 색상 범례 — 확대/축소 묶음이 켜져 있으면 그 왼쪽에, 꺼져 있으면 오른쪽 끝에 윗변을 맞춘다.
              z-index는 상단 헤더(z-40)와 모바일 하단 시트 패널(z-30)보다 낮게 둬서 시트에 가리면 같이 가려진다. */}
        {showThemeLegend && (
          <div
            className={`${MAP_OVERLAY_CARD} absolute z-20 p-3.5 ${overlayTopClass} ${showZoomControl && zoomFits ? "right-16" : "right-3"}`}
          >
            <p className="text-steel text-caption mb-2 font-semibold">테마 색상</p>
            <div className="space-y-1.5">
              {Object.entries(LCLSSYSTM1_COLORS).map(([code, color]) => (
                <div key={code} className="text-ink text-caption flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: color }}
                  />
                  {LCLSSYSTM1_LABELS[code] ?? code}
                </div>
              ))}
              {/* 카카오 검색 결과 마커는 카카오 브랜드 옐로우(#FEE500)로 표시된다 */}
              <div className="text-ink text-caption flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: "#FEE500" }}
                />
                카카오
              </div>
            </div>
          </div>
        )}

        {/* 비상시 주변시설 바로가기 — 메뉴 안에도 있지만, 급할 때 한 번에 누를 수 있게 따로 둔다. */}
        {!emergency.open && showFloatingRow ? (
          <button
            type="button"
            onClick={openEmergency}
            className={`${MAP_CONTROL_SURFACE} text-ink text-label absolute left-3 z-[61] flex h-11 items-center gap-1.5 rounded-full pr-4 pl-3 font-semibold whitespace-nowrap`}
            style={{ bottom: mapBottomOverlayPx + (isMobileSheetLayout ? 12 : 40) }}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-50 dark:bg-red-900/30">
              <Siren className="h-4 w-4 text-red-600 dark:text-red-300" aria-hidden="true" />
            </span>
            비상·충전·화장실
          </button>
        ) : null}

        {/* 내 위치 + 지도 기능 드롭다운(초기화 / 내 위치 / 확대·축소 / 테마 범례 / 비상시 주변시설) */}
        <div
          ref={mapMenuRef}
          // 모바일에서는 비상 패널이 화면 폭을 거의 다 쓰므로, 전화 버튼을 가리지 않게 패널이 열린 동안 숨긴다.
          className={`absolute right-3 z-[61] flex-col items-center gap-2 ${showFloatingRow && !(isMobileSheetLayout && emergency.open) ? "flex" : "hidden"}`}
          style={{ bottom: mapBottomOverlayPx + 12 }}
        >
          <button
            type="button"
            onClick={handleLocateClick}
            aria-label={myLocationStatus === "active" ? "내 위치 끄기" : "내 위치"}
            aria-pressed={myLocationStatus === "active"}
            aria-describedby={showLocationErrorToast ? "map-location-error" : undefined}
            className={`${MAP_CONTROL_SURFACE} flex h-11 w-11 items-center justify-center rounded-full ${
              myLocationStatus === "active"
                ? "text-navy-500"
                : myLocationStatus === "error"
                  ? "text-error"
                  : "text-ink"
            }`}
          >
            <LocateFixed
              className={`h-5 w-5 ${myLocationStatus === "locating" ? "animate-pulse" : ""}`}
              aria-hidden="true"
            />
          </button>
          {mapMenuOpen && (
            <div
              className={`${MAP_OVERLAY_CARD} animate-rise absolute right-14 bottom-0 w-52 overflow-hidden py-2`}
            >
              <button
                type="button"
                onClick={() => setMapManualResetTrigger((n) => n + 1)}
                className={MAP_MENU_ITEM}
              >
                <span className="flex items-center gap-2.5">
                  <RotateCcw className="text-steel h-4 w-4 shrink-0" aria-hidden="true" />
                  초기화
                </span>
              </button>
              <button type="button" onClick={handleLocateClick} className={MAP_MENU_ITEM}>
                <span className="flex items-center gap-2.5">
                  <LocateFixed
                    className={`text-steel h-4 w-4 shrink-0 ${myLocationStatus === "locating" ? "animate-pulse" : ""}`}
                    aria-hidden="true"
                  />
                  내 위치
                </span>
                {myLocationStatus === "active" && (
                  <Check className="text-accent h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowZoomControl((v) => !v)}
                className={MAP_MENU_ITEM}
              >
                <span className="flex items-center gap-2.5">
                  <ZoomIn className="text-steel h-4 w-4 shrink-0" aria-hidden="true" />
                  확대/축소
                </span>
                {showZoomControl && (
                  <Check className="text-accent h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowThemeLegend((v) => !v)}
                className={MAP_MENU_ITEM}
              >
                <span className="flex items-center gap-2.5">
                  <Palette className="text-steel h-4 w-4 shrink-0" aria-hidden="true" />
                  테마 범례
                </span>
                {showThemeLegend && (
                  <Check className="text-accent h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
              <span className="bg-hairline-soft mx-4 my-1 block h-px" aria-hidden="true" />
              <button
                type="button"
                onClick={openEmergency}
                aria-pressed={emergency.open}
                className={MAP_MENU_ITEM}
              >
                <span className="flex items-center gap-2.5">
                  <Siren className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                  비상·편의 안전망
                </span>
                {emergency.open && (
                  <Check className="text-accent h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setMapMenuOpen((v) => !v)}
            className={`${MAP_CONTROL_SURFACE} text-ink flex h-11 w-11 items-center justify-center rounded-full ${
              mapMenuOpen ? "bg-ink! text-background!" : ""
            }`}
            aria-label="지도 기능 목록"
            aria-expanded={mapMenuOpen}
            aria-describedby={showLocationErrorToast ? "map-location-error" : undefined}
          >
            <MoreVertical className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

function getMyLocationErrorCopy(errorReason: MyLocationErrorReason): {
  title: string;
  help: string;
} {
  if (errorReason === "denied") {
    return {
      title: "위치 권한이 꺼져 있어요",
      help: "브라우저에서 위치 권한을 켜면 내 위치를 지도에 표시할 수 있어요."
    };
  }
  return {
    title: "위치를 다시 확인해 주세요",
    help: "위치를 확인하지 못했어요. 위치 없이 계속 둘러볼 수 있어요."
  };
}
