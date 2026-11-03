"use client";

// 지도·코스 공용 장소 검색 사이드바.
// 검색 입력 + 필터 토글 + 결과 목록 ↔ 장소 상세 를 한 컴포넌트로 묶는다(표현형).
// 각 화면이 usePlaceSearch/useFilters 를 소유해 값을 넘기고, 지도 화면은 같은 값으로 마커도 그린다.
// 필터 열림 상태와 목록 스크롤 위치는 이 컴포넌트가 내부 보존한다(상세로 갔다 와도 유지).
import { useCallback, useRef, useState } from "react";
import { Search, ChevronLeft, SearchX } from "lucide-react";
import { FilterToggleSection } from "@/components/search/FilterPanel";
import SearchResultList, { SearchResultSkeleton } from "@/components/search/SearchResultList";
import TourismDetailPanel, {
  type PlaceRouteGuideState,
  type RouteOriginPhase,
  type RouteOriginPlace
} from "@/components/search/TourismDetailPanel";
import { ListPagination } from "@/components/community/ListPagination";
import type { Filters } from "@/components/PlaceFilters";
import type { SearchPlace } from "@/lib/search/kakaoSearch";
import { SEARCH_PAGE_SIZE, type TourismDetail } from "@/hooks/usePlaceSearch";
import type { RouteMode } from "@/lib/kakao/directions";

interface Props {
  // 검색 입력
  keyword: string;
  setKeyword: (v: string) => void;
  onSearch: (kw: string) => void;
  isSearching?: boolean;

  // 필터 (useFilters 결과)
  filters: Filters;
  set: <K extends keyof Filters>(key: K, val: Filters[K]) => void;
  toggleList: (key: "themes" | "accessibility", item: string) => void;
  guOptions: string[];
  dongOptions: string[];
  activeCount: number;
  onResetFilters: () => void;
  defaultFilterOpen?: boolean;

  // 결과 목록
  places: SearchPlace[];
  searchCount: number; // 실제 검색 결과 수
  hasActiveFilter: boolean; // true면 검색/필터가 켜진 상태 — 0개여도 핫플레이스로 대체하지 않는다.
  isLoadingTopRated?: boolean; // 필터 없이 기본으로 보여주는 핫플레이스 최초 로딩 중
  onSelectPlace: (id: string) => void;

  // 검색 결과 페이징 (50개씩) — 넘기지 않으면 페이징 UI를 표시하지 않는다.
  searchPage?: number;
  searchTotal?: number;
  /** 헤더 "검색 결과 N개" — DB 전체 + 카카오 결과. 없으면 searchTotal·목록 길이 중 큰 값. */
  searchResultCount?: number;
  onSearchPageChange?: (page: number) => void;

  // 상세 (usePlaceSearch 결과)
  searchDetail: SearchPlace | null;
  tourismDetail: TourismDetail | null;
  isLoadingDetail: boolean;
  onBackFromDetail: () => void;
  onLikeChange?: () => void;

  // 상세의 "내 코스에 추가" 액션 (넘기면 상세 헤더에 버튼 표시). 현재 상세 장소 대상.
  detailAction?: () => void;

  // 경로안내 (지도 탭)
  onStartRoute?: (mode: RouteMode) => void;
  onBeginRoute?: () => void;
  routeOrigin?: RouteOriginPlace | null;
  routeOriginPhase?: RouteOriginPhase;
  onPickOrigin?: (place: RouteOriginPlace) => void;
  onChangeOrigin?: () => void;
  onDismissRoute?: () => void;
  routeGuide?: PlaceRouteGuideState | null;

  // 사이드바 레벨 뒤로가기 (코스 편집 전용). 있으면 목록 상단에 뒤로 버튼.
  onBack?: () => void;

  // true면 로딩·결과 없음 안내를 이 컴포넌트가 직접 보여주지 않는다 — 부모가 지도 위
  // 오버레이로 대신 보여주는 화면(지도 검색)에서 쓴다.
  hideInlineStatus?: boolean;
}

export default function PlaceSearchSidebar({
  keyword,
  setKeyword,
  onSearch,
  isSearching = false,
  filters,
  set,
  toggleList,
  guOptions,
  dongOptions,
  activeCount,
  onResetFilters,
  defaultFilterOpen = false,
  places,
  searchCount,
  hasActiveFilter,
  isLoadingTopRated = false,
  onSelectPlace,
  searchPage = 0,
  searchTotal = 0,
  searchResultCount,
  onSearchPageChange,
  searchDetail,
  tourismDetail,
  isLoadingDetail,
  onBackFromDetail,
  onLikeChange,
  detailAction,
  onStartRoute,
  onBeginRoute,
  routeOrigin,
  routeOriginPhase,
  onPickOrigin,
  onChangeOrigin,
  onDismissRoute,
  routeGuide,
  onBack,
  hideInlineStatus = false
}: Props) {
  // 필터 열림 상태 · 목록 스크롤 위치를 이 컴포넌트가 보존 (상세로 전환돼도 인스턴스는 유지됨).
  const [filterOpen, setFilterOpen] = useState(defaultFilterOpen);
  const listScrollRef = useRef(0);
  const setListEl = useCallback((el: HTMLDivElement | null) => {
    if (el) el.scrollTop = listScrollRef.current;
  }, []);

  // 상세 화면 — DB/카카오 출처 모두 TourismDetailPanel 이 sp.source 로 분기해 처리한다.
  if (searchDetail) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <TourismDetailPanel
          sp={searchDetail}
          detail={tourismDetail}
          isLoading={isLoadingDetail}
          onBack={onBackFromDetail}
          onLikeChange={onLikeChange}
          onAddToCourse={detailAction}
          onStartRoute={onStartRoute}
          onBeginRoute={onBeginRoute}
          routeOrigin={routeOrigin}
          routeOriginPhase={routeOriginPhase}
          onPickOrigin={onPickOrigin}
          onChangeOrigin={onChangeOrigin}
          onDismissRoute={onDismissRoute}
          routeGuide={routeGuide}
        />
      </div>
    );
  }

  // 검색 + 필터 + 목록 화면
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {onBack && (
        <div className="border-hairline shrink-0 border-b">
          <button
            onClick={onBack}
            className="text-ink hover:bg-surface-soft flex min-h-11 w-full items-center gap-1.5 px-3 py-2.5 text-sm font-semibold transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            코스로 돌아가기
          </button>
        </div>
      )}

      {/* 검색 — 채워진 입력창(카카오맵/네이버지도 시트 상단과 같은 형태) */}
      <div className="shrink-0 px-4 pt-1 pb-3 md:pt-4">
        <div className="relative">
          <Search
            className="text-stone pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            enterKeyHint="search"
            placeholder="장소·주소 검색"
            aria-label="장소 검색, 입력 후 엔터"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSearch(keyword)}
            className="bg-surface text-ink placeholder:text-stone focus:border-brand-500 focus:bg-background focus-visible:ring-brand-500/40 h-12 w-full rounded-xl border border-transparent pr-4 pl-10 text-[15px] transition-colors focus:outline-none focus-visible:ring-2"
          />
        </div>
      </div>

      {/* 필터 토글 */}
      <FilterToggleSection
        filters={filters}
        set={set}
        toggleList={toggleList}
        guOptions={guOptions}
        dongOptions={dongOptions}
        activeCount={activeCount}
        onReset={onResetFilters}
        open={filterOpen}
        onOpenChange={setFilterOpen}
      />

      {/* 검색 결과 or 후기 평점 상위 장소 */}
      <div
        ref={setListEl}
        onScroll={(e) => {
          listScrollRef.current = e.currentTarget.scrollTop;
        }}
        className="flex-1 overflow-y-auto"
      >
        <div className="bg-background/95 sticky top-0 z-[1] px-4 pt-3 pb-1.5 backdrop-blur-sm">
          <span className="text-steel text-[13px] font-semibold" aria-live="polite">
            {isSearching
              ? "검색 중…"
              : hasActiveFilter
                ? `검색 결과 ${searchResultCount ?? Math.max(searchTotal, searchCount)}개`
                : isLoadingTopRated
                  ? "핫플레이스"
                  : `핫플레이스 ${places.length}개`}
          </span>
        </div>
        {hideInlineStatus ? (
          // 로딩·결과 없음 안내를 지도 위 오버레이로 대신 보여주는 화면(지도 검색)에서는
          // 목록 자리에 문구 없이 같은 모양의 skeleton 만 둬서 오버레이 안내와 겹치지 않게 한다.
          isSearching || (!hasActiveFilter && isLoadingTopRated) ? (
            <SearchResultSkeleton />
          ) : (
            <SearchResultList places={places} onSelect={onSelectPlace} />
          )
        ) : isSearching || (!hasActiveFilter && isLoadingTopRated) ? (
          <div role="status" aria-label={hasActiveFilter ? "검색 중..." : "불러오는 중..."}>
            <SearchResultSkeleton />
          </div>
        ) : places.length === 0 && hasActiveFilter ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
            <SearchX className="text-stone h-8 w-8" aria-hidden="true" />
            <p className="text-ink text-sm font-semibold">조건에 맞는 장소가 없어요</p>
            {activeCount > 0 ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="border-hairline text-ink hover:bg-surface-soft mt-1 inline-flex h-11 items-center rounded-full border px-4 text-[13px] font-semibold whitespace-nowrap"
              >
                필터 초기화
              </button>
            ) : null}
          </div>
        ) : (
          <SearchResultList places={places} onSelect={onSelectPlace} />
        )}
      </div>

      {/* 페이징 — 목록 스크롤 영역 밖에 고정해, 목록을 내려 스크롤해도 항상 보인다 */}
      {onSearchPageChange && (
        <div className="border-hairline bg-background shrink-0 border-t">
          <ListPagination
            page={searchPage}
            total={searchTotal}
            pageSize={SEARCH_PAGE_SIZE}
            onChange={onSearchPageChange}
            compact
          />
        </div>
      )}
    </div>
  );
}
