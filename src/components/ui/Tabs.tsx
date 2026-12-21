"use client";

import * as React from "react";

import { cn } from "./utils";

// v2 탭
// - segmented: 밑줄형(토스 상단 탭) — 활성은 ink 글자 + 2px ink 밑줄
// - pill: 채운 칩 — 활성 accent, 비활성 bg-surface
// - segment: 세그먼트 컨트롤 — 회색 트랙 안 흰 썸(2~3개 하위 구분용)
export interface TabItem {
  key: string;
  label: React.ReactNode;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  value: string;
  onValueChange: (key: string) => void;
  variant?: "segmented" | "pill" | "segment";
  className?: string;
  /** 탭 묶음의 접근성 이름 */
  ariaLabel?: string;
}

export function Tabs({
  items,
  value,
  onValueChange,
  variant = "segmented",
  className,
  ariaLabel
}: TabsProps) {
  if (variant === "segment") {
    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn("bg-surface flex gap-1 rounded-xl p-1", className)}
      >
        {items.map(({ key, label, count }) => {
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => onValueChange(key)}
              className={cn(
                "text-label focus-visible:ring-ring flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg px-3 font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] focus-visible:ring-2 focus-visible:outline-none",
                active
                  ? "bg-elevated text-ink shadow-[0_1px_3px_rgb(0_0_0/0.08)]"
                  : "text-steel hover:text-ink"
              )}
            >
              {label}
              {count !== undefined && (
                <span className={cn("tabular", active ? "text-accent" : "text-stone")}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === "pill") {
    return (
      <div role="group" aria-label={ariaLabel} className={cn("scroll-row gap-2", className)}>
        {items.map(({ key, label, count }) => {
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => onValueChange(key)}
              className={cn(
                "pressable text-label focus-visible:ring-ring inline-flex min-h-11 items-center gap-1 rounded-full px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none",
                active
                  ? "bg-accent text-accent-foreground"
                  : "bg-surface text-slate hover:bg-elevated-pressed"
              )}
            >
              {label}
              {count !== undefined && <span className="tabular opacity-75">{count}</span>}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "border-hairline-soft flex [scrollbar-width:none] overflow-x-auto border-b [&::-webkit-scrollbar]:hidden",
        className
      )}
    >
      {items.map(({ key, label, count }) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => onValueChange(key)}
            className={cn(
              "text-subheading focus-visible:ring-ring -mb-px flex min-h-12 shrink-0 items-center gap-1 border-b-2 px-3 whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
              active ? "text-ink border-ink" : "text-stone hover:text-slate border-transparent"
            )}
          >
            {label}
            {count !== undefined && (
              <span className={cn("tabular text-label", active ? "text-accent" : "text-mute")}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
