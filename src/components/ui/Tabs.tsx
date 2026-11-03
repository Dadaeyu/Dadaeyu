"use client";

import * as React from "react";

import { cn } from "./utils";

// Mintlify 탭 (DESIGN.md segmented-tab / pill-tab).
// segmented = 밑줄형, pill = 알약형(활성은 브랜드 민트 강조).
export interface TabItem {
  key: string;
  label: React.ReactNode;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  value: string;
  onValueChange: (key: string) => void;
  variant?: "segmented" | "pill";
  className?: string;
}

export function Tabs({ items, value, onValueChange, variant = "segmented", className }: TabsProps) {
  if (variant === "pill") {
    return (
      <div
        className={cn(
          "flex [scrollbar-width:none] gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden",
          className
        )}
      >
        {items.map(({ key, label, count }) => (
          <button
            key={key}
            onClick={() => onValueChange(key)}
            className={cn(
              "min-h-11 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              value === key
                ? "bg-accent text-accent-foreground"
                : "bg-surface text-slate hover:bg-hairline-soft"
            )}
          >
            {label}
            {count !== undefined && <span className="ml-1 opacity-70">{count}</span>}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "border-hairline flex [scrollbar-width:none] overflow-x-auto border-b [&::-webkit-scrollbar]:hidden",
        className
      )}
    >
      {items.map(({ key, label, count }) => (
        <button
          key={key}
          onClick={() => onValueChange(key)}
          className={cn(
            "-mb-px flex min-h-11 items-center gap-1.5 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
            value === key
              ? "text-ink border-accent border-b-2"
              : "text-steel hover:text-ink border-b-2 border-transparent"
          )}
        >
          {label}
          {count !== undefined && (
            <span
              className={cn(
                "rounded-full px-1.5 text-xs",
                value === key
                  ? "bg-accent-soft text-accent-soft-foreground"
                  : "bg-surface text-steel"
              )}
            >
              {count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
