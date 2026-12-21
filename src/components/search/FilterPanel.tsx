"use client";

import { useState } from "react";
import { SlidersHorizontal, ChevronDown, RotateCcw, X } from "lucide-react";
import { FilterFields, type Filters } from "@/components/PlaceFilters";
import { useFilterOptions } from "@/lib/filterOptions";
import { SymbolIcon } from "@/components/ui/SymbolIcon";
import { ACCESS_SYMBOL, CATEGORY_SYMBOL } from "./categoryIcons";

interface FilterPanelProps {
  filters: Filters;
  set: <K extends keyof Filters>(key: K, val: Filters[K]) => void;
  toggleList: (key: "themes" | "accessibility", item: string) => void;
  guOptions?: string[];
  dongOptions?: string[];
  activeCount: number;
  onReset: () => void;
}

// 검색 패널 필터 — 접힌 상태가 기본: 한 줄 가로 칩 줄([필터 n] + 접근성 빠른 칩 + 초기화)만 보여
// 결과 목록이 바로 보이게 한다. [필터]를 누르면 나머지 조건(테마·인원·위치·날짜·별점·즐겨찾기)이 펼쳐진다.
// open/onOpenChange 를 넘기면 부모가 열림 상태를 제어한다(상세→뒤로 시에도 상태 유지).
// 안 넘기면 내부 상태(defaultOpen 초기값)를 쓴다.
// variant="floating" 은 지도 위에 띄우는 모양(흰 채움 칩 + 그림자, 펼친 필터는 떠 있는 카드).
export function FilterToggleSection({
  filters,
  set,
  toggleList,
  guOptions,
  dongOptions,
  activeCount,
  onReset,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  variant = "sheet"
}: FilterPanelProps & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  variant?: "sheet" | "floating";
}) {
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    else setOpenState(next);
  };
  const { accessibility: accessOptions, themes: themeOptions } = useFilterOptions();
  const floating = variant === "floating";

  const chipBase =
    "pressable text-label flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:min-h-9";
  const chipIdle = floating
    ? "bg-elevated text-slate shadow-float [.high-contrast_&]:border-2 [.high-contrast_&]:border-hairline"
    : "bg-surface text-slate hover:bg-elevated-pressed";
  const chipActive = floating
    ? "bg-accent text-accent-foreground shadow-float [.high-contrast_&]:border-2 [.high-contrast_&]:border-hairline"
    : "bg-accent-soft text-accent-soft-foreground";

  const fields = (
    <FilterFields
      filters={filters}
      set={set}
      toggleList={toggleList}
      guOptions={guOptions}
      dongOptions={dongOptions}
      compact
      hideAccessibility
    />
  );

  return (
    <div className={floating ? "pointer-events-none" : "border-hairline-soft shrink-0 border-b"}>
      <div
        className={`scroll-row pointer-events-auto items-center gap-2 ${floating ? "scroll-px-3 px-3 pt-1 pb-3" : "scroll-px-4 px-4 pb-3"}`}
        role="group"
        aria-label="빠른 필터"
      >
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={activeCount > 0 ? `필터, ${activeCount}개 적용됨` : "필터"}
          className={`${chipBase} ${open ? "bg-ink text-background shadow-float" : activeCount > 0 ? chipActive : chipIdle}`}
        >
          <SlidersHorizontal className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
          필터
          {activeCount > 0 && (
            <span
              aria-hidden="true"
              className={`tabular text-caption flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-bold ${
                open || floating
                  ? "bg-accent-foreground text-accent"
                  : "bg-accent text-accent-foreground"
              }`}
            >
              {activeCount}
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
        {accessOptions.map((a) => {
          const active = filters.accessibility.includes(a.code);
          return (
            <button
              key={a.code}
              type="button"
              aria-pressed={active}
              onClick={() => toggleList("accessibility", a.code)}
              className={`${chipBase} ${active ? chipActive : chipIdle}`}
            >
              {ACCESS_SYMBOL[a.code] ? (
                <SymbolIcon name={ACCESS_SYMBOL[a.code]} size={20} className="-ml-1" />
              ) : null}
              {a.name}
            </button>
          );
        })}
        {/* 지도(floating)에서는 카테고리도 한 줄에 — 카카오맵 카테고리 줄처럼 바로 좁힌다. */}
        {floating
          ? themeOptions.map((t) => {
              const active = filters.themes.includes(t.code);
              return (
                <button
                  key={t.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleList("themes", t.code)}
                  className={`${chipBase} ${active ? chipActive : chipIdle}`}
                >
                  {CATEGORY_SYMBOL[t.code] ? (
                    <SymbolIcon name={CATEGORY_SYMBOL[t.code]} size={20} className="-ml-1" />
                  ) : null}
                  {t.name}
                </button>
              );
            })
          : null}
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className={`${chipBase} ${floating ? "bg-elevated text-steel shadow-float [.high-contrast_&]:border-hairline [.high-contrast_&]:border-2" : "text-steel hover:text-ink bg-transparent px-2"}`}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            초기화
          </button>
        )}
      </div>
      {open ? (
        floating ? (
          <div className="surface-group shadow-float animate-rise pointer-events-auto mx-3 flex max-h-[min(60dvh,28rem)] flex-col overflow-hidden">
            <div className="flex shrink-0 items-center justify-between px-5 pt-4 pb-2">
              <p className="text-ink text-heading">필터</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="필터 닫기"
                className="pressable text-steel hover:bg-surface -mr-2 flex h-11 w-11 items-center justify-center rounded-full"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{fields}</div>
            <div className="border-hairline-soft flex shrink-0 gap-2 border-t p-3">
              <button
                type="button"
                onClick={onReset}
                disabled={activeCount === 0}
                className="pressable bg-surface text-ink text-subheading flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                초기화
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed text-subheading flex h-12 flex-[2] items-center justify-center rounded-2xl"
              >
                결과 보기
              </button>
            </div>
          </div>
        ) : (
          <div className="border-hairline-soft max-h-[40vh] overflow-y-auto border-t px-4 pt-3 pb-4 md:max-h-[320px]">
            {fields}
          </div>
        )
      ) : null}
    </div>
  );
}
