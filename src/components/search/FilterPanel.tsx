"use client";

import { useState } from "react";
import { SlidersHorizontal, ChevronDown, RotateCcw } from "lucide-react";
import { FilterFields, type Filters } from "@/components/PlaceFilters";
import { useFilterOptions } from "@/lib/filterOptions";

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
  onOpenChange
}: FilterPanelProps & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;
  const toggleOpen = () => {
    const next = !open;
    if (onOpenChange) onOpenChange(next);
    else setOpenState(next);
  };
  const { accessibility: accessOptions } = useFilterOptions();

  const chipBase =
    "flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none active:scale-[0.98] md:h-9";
  const chipIdle = "border-hairline bg-background text-steel hover:border-stone hover:text-ink";
  const chipActive = "border-transparent bg-accent-soft text-accent-soft-foreground font-semibold";

  return (
    <div className="border-hairline shrink-0 border-b">
      <div
        className="flex [scrollbar-width:none] items-center gap-1.5 overflow-x-auto px-4 pb-3 [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="빠른 필터"
      >
        <button
          type="button"
          onClick={toggleOpen}
          aria-expanded={open}
          aria-label={activeCount > 0 ? `필터, ${activeCount}개 적용됨` : "필터"}
          className={`${chipBase} ${open || activeCount > 0 ? "border-ink text-ink bg-background font-semibold" : chipIdle}`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          필터
          {activeCount > 0 && (
            <span
              aria-hidden="true"
              className="bg-accent text-accent-foreground flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold"
            >
              {activeCount}
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
        {accessOptions.length > 0 ? (
          <span className="bg-hairline h-5 w-px shrink-0" aria-hidden="true" />
        ) : null}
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
              {a.name}
            </button>
          );
        })}
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className={`${chipBase} text-stone hover:text-ink border-transparent bg-transparent px-2`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            초기화
          </button>
        )}
      </div>
      {open && (
        <div className="border-hairline max-h-[40vh] overflow-y-auto border-t px-4 pt-3 pb-4 md:max-h-[320px]">
          <FilterFields
            filters={filters}
            set={set}
            toggleList={toggleList}
            guOptions={guOptions}
            dongOptions={dongOptions}
            compact
            hideAccessibility
          />
        </div>
      )}
    </div>
  );
}
