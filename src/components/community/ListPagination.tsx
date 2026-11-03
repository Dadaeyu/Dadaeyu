"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { totalPages as calcTotalPages } from "@/lib/pagination";

type ListPaginationProps = {
  page: number;
  total: number;
  pageSize: number;
  disabled?: boolean;
  onChange: (page: number) => void;
  // 좁은 사이드바(지도 검색 결과 하단 등)용 — 버튼/여백을 줄여 영역 높이를 낮춘다.
  compact?: boolean;
  // canvas: 회색 캔버스 위 채운(흰) 원형 버튼 — 커뮤니티 목록용. 기본(outline)은 지도 등 기존 화면 그대로.
  tone?: "outline" | "canvas";
};

export function ListPagination({
  page,
  total,
  pageSize,
  disabled = false,
  onChange,
  compact = false,
  tone = "outline"
}: ListPaginationProps) {
  const pages = calcTotalPages(total, pageSize);
  if (total <= pageSize) return null;

  if (tone === "canvas") {
    const btn =
      "bg-elevated text-ink pressable focus-visible:ring-ring flex h-11 w-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40";
    return (
      <div className="flex items-center justify-center gap-4 pt-1">
        <button
          type="button"
          className={btn}
          disabled={disabled || page <= 0}
          onClick={() => onChange(page - 1)}
          aria-label="이전 페이지"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <span
          className="text-steel text-label tabular min-w-12 text-center"
          data-speakable="true"
          tabIndex={0}
          aria-label={`현재 ${page + 1}페이지, 총 ${pages}페이지`}
        >
          <span className="text-ink font-semibold">{page + 1}</span> / {pages}
        </span>
        <button
          type="button"
          className={btn}
          disabled={disabled || page >= pages - 1}
          onClick={() => onChange(page + 1)}
          aria-label="다음 페이지"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-center gap-2 ${compact ? "py-1" : "pt-2"}`}>
      <Button
        variant="outline"
        size={compact ? "iconSm" : "sm"}
        disabled={disabled || page <= 0}
        onClick={() => onChange(page - 1)}
        aria-label="이전 페이지"
      >
        <ChevronLeft className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </Button>
      <span
        className={`text-stone ${compact ? "text-xs" : "text-sm"}`}
        data-speakable="true"
        tabIndex={0}
        aria-label={`현재 ${page + 1}페이지, 총 ${pages}페이지`}
      >
        {page + 1} / {pages}
      </span>
      <Button
        variant="outline"
        size={compact ? "iconSm" : "sm"}
        disabled={disabled || page >= pages - 1}
        onClick={() => onChange(page + 1)}
        aria-label="다음 페이지"
      >
        <ChevronRight className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      </Button>
    </div>
  );
}
