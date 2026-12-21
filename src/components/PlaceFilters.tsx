"use client";

// 장소 필터(접근성/인원수/테마/위치/일정/별점/즐겨찾기) 상태 훅과 필터 UI 필드 모음.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Minus, Star, Heart, X } from "lucide-react";
import { useFilterOptions } from "@/lib/filterOptions";
import { resolveEndAfterStartChange } from "@/lib/date-range";
import { Select } from "@/components/ui/Select";
import { DateField } from "@/components/ui/DateField";
import { useAuth } from "@/context/AuthContext";
import { buildLoginHrefForCurrentLocation } from "@/lib/search/placeReviewHref";
import { SymbolIcon } from "@/components/ui/SymbolIcon";
import { ACCESS_SYMBOL, CATEGORY_SYMBOL } from "@/components/search/categoryIcons";

export const AGE_GROUPS = ["영유아", "어린이", "청소년", "성인", "고령자"];

export interface Filters {
  accessibility: string[];
  gu: string;
  dong: string;
  themes: string[];
  headcount: number;
  dateFrom: string;
  dateTo: string;
  minRating: number;
  favoritesOnly: boolean;
}

export const DEFAULT_FILTERS: Filters = {
  accessibility: [],
  gu: "",
  dong: "",
  themes: [],
  headcount: 1,
  dateFrom: "",
  dateTo: "",
  minRating: 0,
  favoritesOnly: false
};

// 필터 상태 관리 훅. hotFilter처럼 화면 고유의 필터는 activeCount에 포함하지 않으므로,
// 소비하는 쪽에서 필요 시 더해서 써야 한다.
export function useFilters(initial?: Partial<Filters>) {
  const [filters, setFilters] = useState<Filters>({ ...DEFAULT_FILTERS, ...initial });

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

  const reset = () => setFilters(DEFAULT_FILTERS);

  const activeCount = [
    filters.accessibility.length > 0,
    filters.gu || filters.dong, // 위치(구/동)는 하나로 카운트
    filters.themes.length > 0,
    filters.headcount > 1,
    filters.dateFrom || filters.dateTo,
    filters.minRating > 0,
    filters.favoritesOnly
  ].filter(Boolean).length;

  return { filters, setFilters, set, toggleList, reset, activeCount };
}

export function FilterFields({
  filters,
  set,
  toggleList,
  guOptions = [],
  dongOptions = [],
  compact = false,
  hideRating = false,
  hideFavorites = false,
  hideAccessibility = false
}: {
  filters: Filters;
  set: <K extends keyof Filters>(key: K, val: Filters[K]) => void;
  toggleList: (key: "themes" | "accessibility", item: string) => void;
  guOptions?: string[];
  dongOptions?: string[];
  compact?: boolean;
  hideRating?: boolean; // 별점 필터를 지원하지 않는 화면(예: AI 추천 코스)에서 숨긴다.
  hideFavorites?: boolean; // 즐겨찾기 필터를 지원하지 않는 화면에서 숨긴다.
  hideAccessibility?: boolean; // 접근성 칩을 바깥(빠른 필터 줄)에서 이미 보여주는 화면에서 숨긴다.
}) {
  // 접근성 · 테마 옵션은 전역 캐시에서 가져온다 (브라우저 첫 진입 시 1회 조회).
  const { accessibility: accessOptions, themes: themeOptions } = useFilterOptions();
  const { user } = useAuth();
  const router = useRouter();
  const [favoritesLoginNotice, setFavoritesLoginNotice] = useState(false);

  const xs = compact ? "text-label" : "text-body";
  // 모바일 터치 목표 44px — 데스크톱(마우스)에서는 조금 줄인다.
  const chip = (active: boolean) =>
    `pressable inline-flex items-center gap-1.5 min-h-11 px-3.5 py-1 md:min-h-9 ${compact ? "text-label" : "text-body"} rounded-full font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
      active
        ? "bg-accent-soft text-accent-soft-foreground [.high-contrast_&]:border-2 [.high-contrast_&]:border-ink"
        : "bg-surface text-slate hover:bg-elevated-pressed [.high-contrast_&]:border [.high-contrast_&]:border-hairline"
    }`;

  // wide(non-compact): 접근성·테마는 칩이 줄바꿈돼야 하니 각각 전체 너비 한 줄씩 쓰고,
  // 나머지(인원수/위치/일정/별점/즐겨찾기)는 짧은 컨트롤들이라 하나의 flex-wrap 줄에 몰아넣어
  // 너비가 넉넉하면 한 줄에, 좁으면 자동으로 다음 줄로 넘어가게 한다(빈 공백·불필요한 줄바꿈 방지).
  const rowsWrap = compact ? "space-y-3" : "space-y-4";
  const row = compact ? "space-y-3" : "flex flex-wrap items-start gap-x-8 gap-y-3";

  return (
    <div className={rowsWrap}>
      {/* 접근성 */}
      {!hideAccessibility && (
        <div>
          <p className={`${xs} text-ink mb-2 font-semibold`}>접근성</p>
          <div className="flex flex-wrap gap-1.5">
            {accessOptions.map((a) => (
              <button
                key={a.code}
                type="button"
                aria-pressed={filters.accessibility.includes(a.code)}
                onClick={() => toggleList("accessibility", a.code)}
                className={chip(filters.accessibility.includes(a.code))}
              >
                {ACCESS_SYMBOL[a.code] ? (
                  <SymbolIcon name={ACCESS_SYMBOL[a.code]} size={20} className="-ml-1" />
                ) : null}
                {a.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 테마 */}
      <div>
        <p className={`${xs} text-ink mb-2 font-semibold`}>테마</p>
        <div className="flex flex-wrap gap-1.5">
          {themeOptions.map((t) => (
            <button
              key={t.code}
              type="button"
              aria-pressed={filters.themes.includes(t.code)}
              onClick={() => toggleList("themes", t.code)}
              className={chip(filters.themes.includes(t.code))}
            >
              {CATEGORY_SYMBOL[t.code] ? (
                <SymbolIcon name={CATEGORY_SYMBOL[t.code]} size={20} className="-ml-1" />
              ) : null}
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <div className={row}>
        {/* 인원수 */}
        <div>
          <p className={`${xs} text-ink mb-2 font-semibold`}>인원수</p>
          <div className="bg-surface focus-within:ring-ring flex h-12 w-fit items-center gap-1 rounded-xl px-0.5 focus-within:ring-2">
            <button
              type="button"
              aria-label="인원수 줄이기"
              onClick={() => set("headcount", Math.max(1, filters.headcount - 1))}
              className="pressable hover:bg-elevated flex h-11 w-11 items-center justify-center rounded-lg"
            >
              <Minus className="text-steel h-3 w-3" />
            </button>
            <input
              type="number"
              min={1}
              aria-label={`인원수 ${filters.headcount}명`}
              value={filters.headcount}
              onChange={(e) => {
                const n = Math.floor(Number(e.target.value));
                set("headcount", Number.isFinite(n) && n > 0 ? n : 1);
              }}
              className={`${xs} tabular w-10 [appearance:textfield] rounded bg-transparent text-center font-semibold focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
            />
            <span className={`${xs} text-steel`}>명</span>
            <button
              type="button"
              aria-label="인원수 늘리기"
              onClick={() => set("headcount", filters.headcount + 1)}
              className="pressable hover:bg-elevated flex h-11 w-11 items-center justify-center rounded-lg"
            >
              <Plus className="text-steel h-3 w-3" />
            </button>
          </div>
        </div>

        {/* 위치 */}
        <div className={compact ? "" : "w-56"}>
          <p className={`${xs} text-ink mb-2 font-semibold`}>위치</p>
          <div className="flex gap-1.5">
            <div className="flex-1">
              <Select
                ariaLabel="구"
                value={filters.gu}
                onChange={(v) => {
                  set("gu", v);
                  set("dong", "");
                }}
                className={xs}
                options={[
                  { value: "", label: "구 전체" },
                  ...guOptions.map((d) => ({ value: d, label: d }))
                ]}
              />
            </div>
            <div className="flex-1">
              <Select
                ariaLabel="동"
                value={filters.dong}
                onChange={(v) => set("dong", v)}
                disabled={!filters.gu || dongOptions.length === 0}
                className={xs}
                options={[
                  { value: "", label: "동 전체" },
                  ...dongOptions.map((d) => ({ value: d, label: d }))
                ]}
              />
            </div>
          </div>
        </div>

        {/* 일정 */}
        <div className={compact ? "" : "w-56"}>
          <p className={`${xs} text-ink mb-2 font-semibold`}>날짜</p>
          <div className="flex items-center gap-1">
            <DateField
              ariaLabel="시작일"
              value={filters.dateFrom}
              max={filters.dateTo || undefined}
              onChange={(dateFrom) => {
                set("dateFrom", dateFrom);
                const nextTo = resolveEndAfterStartChange(dateFrom, filters.dateTo, true);
                if (nextTo !== filters.dateTo) set("dateTo", nextTo);
              }}
              className={xs}
            />
            <span className="text-stone shrink-0 text-xs">~</span>
            <DateField
              ariaLabel="종료일"
              value={filters.dateTo}
              min={filters.dateFrom || undefined}
              onChange={(dateTo) => {
                if (filters.dateFrom && dateTo && dateTo < filters.dateFrom) return;
                set("dateTo", dateTo);
              }}
              className={xs}
            />
          </div>
        </div>

        {/* 별점 */}
        {!hideRating && (
          <div>
            <p className={`${xs} text-ink mb-2 font-semibold`}>별점</p>
            <div className="flex h-11 items-center">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`별점 ${s}점 이상`}
                  aria-pressed={filters.minRating === s}
                  onClick={() => set("minRating", filters.minRating === s ? 0 : s)}
                  className="flex h-11 w-9 items-center justify-center"
                >
                  <Star
                    className={`h-5 w-5 transition-colors ${s <= filters.minRating ? "fill-yellow-400 text-yellow-500" : "text-hairline"}`}
                  />
                </button>
              ))}
              {filters.minRating > 0 && (
                <span className="text-steel ml-1 text-xs">{filters.minRating}점↑</span>
              )}
            </div>
          </div>
        )}

        {/* 즐겨찾기 */}
        {!hideFavorites && (
          <div>
            <p className={`${xs} text-ink mb-2 font-semibold`}>즐겨찾기</p>
            <button
              type="button"
              aria-pressed={filters.favoritesOnly}
              aria-describedby={favoritesLoginNotice ? "favorites-login-notice" : undefined}
              onClick={() => {
                if (!user) {
                  // 비로그인은 즐겨찾기가 있을 수 없으니 필터를 켜지 않는다(빈 결과만 보이는 대신
                  // 이유와 로그인 버튼을 바로 아래에 보여준다).
                  setFavoritesLoginNotice(true);
                  return;
                }
                setFavoritesLoginNotice(false);
                set("favoritesOnly", !filters.favoritesOnly);
              }}
              className={`pressable text-label flex h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold ${
                filters.favoritesOnly
                  ? "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300"
                  : "bg-surface text-slate hover:bg-elevated-pressed"
              }`}
            >
              <Heart
                aria-hidden="true"
                className={`h-3.5 w-3.5 ${filters.favoritesOnly ? "fill-red-500 text-red-500" : ""}`}
              />
              즐겨찾기만 보기
            </button>
            {favoritesLoginNotice && !user ? (
              <div
                id="favorites-login-notice"
                role="alert"
                className="border-hairline bg-surface-soft mt-2 flex items-start gap-2 rounded-lg border p-2.5"
              >
                <p className="text-ink min-w-0 flex-1 text-xs leading-relaxed">
                  즐겨찾기는 로그인 후 이용할 수 있어요. 로그인하면 저장한 장소만 모아 볼 수 있어요.
                </p>
                <button
                  type="button"
                  onClick={() => router.push(buildLoginHrefForCurrentLocation(window.location))}
                  className="bg-primary text-primary-foreground hover:bg-charcoal flex min-h-11 shrink-0 items-center rounded-full px-3 text-xs font-semibold md:min-h-8"
                >
                  로그인
                </button>
                <button
                  type="button"
                  aria-label="안내 닫기"
                  onClick={() => setFavoritesLoginNotice(false)}
                  className="text-stone hover:text-ink flex h-11 w-11 shrink-0 items-center justify-center rounded-full md:h-8 md:w-8"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
