"use client";

import { Check } from "lucide-react";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import { cn } from "@/components/ui/utils";

/** 필요한 도움(접근성 코드) → 의미 아이콘. 코드 id 우선, 이름은 예전 저장값 대비. */
const ACCESS_ICON_BY_ID: Record<string, SymbolIconName> = {
  GT: "wheelchair",
  BD: "eye",
  DF: "ear",
  IF: "baby-bottle",
  MT: "baby",
  SN: "elder"
};
const ACCESS_ICON_BY_NAME: [RegExp, SymbolIconName][] = [
  [/보행|휠체어|지체/u, "wheelchair"],
  [/시각/u, "eye"],
  [/청각/u, "ear"],
  [/영유아|유아|유모차/u, "baby-bottle"],
  [/임산부|임신/u, "baby"],
  [/고령|어르신|노인/u, "elder"]
];

/** 선호 테마(관광 타입 코드) → 의미 아이콘 */
const THEME_ICON_BY_ID: Record<string, SymbolIconName> = {
  "12": "park",
  "14": "museum",
  "15": "party",
  "25": "compass",
  "28": "bicycle",
  "32": "bed",
  "38": "shopping",
  "39": "food",
  "41": "star",
  "42": "bulb"
};
const THEME_ICON_BY_NAME: [RegExp, SymbolIconName][] = [
  [/관광/u, "park"],
  [/문화/u, "museum"],
  [/축제|공연|행사/u, "party"],
  [/코스/u, "compass"],
  [/레포츠/u, "bicycle"],
  [/숙박/u, "bed"],
  [/쇼핑/u, "shopping"],
  [/음식|맛집/u, "food"],
  [/빵/u, "star"],
  [/과학|산업/u, "bulb"]
];

export type PreferenceKind = "access" | "theme";

export function preferenceIcon(kind: PreferenceKind, codeId: string | null, name: string) {
  const byId = kind === "access" ? ACCESS_ICON_BY_ID : THEME_ICON_BY_ID;
  if (codeId && byId[codeId]) return byId[codeId];
  const byName = kind === "access" ? ACCESS_ICON_BY_NAME : THEME_ICON_BY_NAME;
  return byName.find(([re]) => re.test(name))?.[1] ?? "pin";
}

export type PreferenceVariant = "pill" | "chip" | "tile";

/**
 * 접근성·테마 선택 버튼 묶음.
 * - chip/pill: 채운 칩(20px 의미 아이콘 + 이름)
 * - tile: 온보딩용 큰 타일(2~3열, 40px 의미 아이콘 + 이름, 선택 시 체크 배지)
 */
export function PreferenceOptionButtons({
  kind,
  items,
  isOn,
  isLocked,
  onToggle,
  disabled,
  variant
}: {
  kind: PreferenceKind;
  items: { key: string; codeId: string | null; name: string }[];
  isOn: (name: string) => boolean;
  isLocked: (name: string) => boolean;
  onToggle: (name: string) => void;
  disabled: boolean;
  variant: PreferenceVariant;
}) {
  if (variant === "tile") {
    return (
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {items.map(({ key, codeId, name }, i) => {
          const on = isOn(name);
          return (
            <button
              key={key}
              type="button"
              disabled={disabled || isLocked(name)}
              aria-pressed={on}
              onClick={() => onToggle(name)}
              style={{ "--stagger": Math.min(i, 8) } as React.CSSProperties}
              className={cn(
                "pressable animate-rise focus-visible:ring-ring relative flex min-h-[6.75rem] flex-col items-start justify-between gap-3 rounded-2xl p-4 text-left transition-[background-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50",
                on
                  ? "bg-accent-soft text-accent-soft-foreground ring-accent ring-2 ring-inset"
                  : "bg-elevated text-ink hover:bg-elevated-pressed"
              )}
            >
              <SymbolIcon
                name={preferenceIcon(kind, codeId, name)}
                size={44}
                className={cn("transition-transform duration-200", on && "scale-110")}
              />
              <span className="text-subheading break-keep">{name}</span>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-3 right-3 flex h-6 w-6 items-center justify-center rounded-full transition-[background-color,transform] duration-200",
                  on
                    ? "bg-accent text-accent-foreground scale-100"
                    : "bg-surface ring-hairline scale-90 text-transparent ring-1 ring-inset"
                )}
              >
                <Check className="h-4 w-4" strokeWidth={3} />
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  const activeClass =
    variant === "pill"
      ? "bg-accent text-accent-foreground"
      : "bg-accent-soft text-accent-soft-foreground";
  const inactiveClass = "bg-surface text-slate hover:bg-elevated-pressed";

  return (
    <div className="flex flex-wrap gap-2">
      {items.map(({ key, codeId, name }) => {
        const on = isOn(name);
        return (
          <button
            key={key}
            type="button"
            disabled={disabled || isLocked(name)}
            aria-pressed={on}
            onClick={() => onToggle(name)}
            className={cn(
              "pressable text-label focus-visible:ring-ring inline-flex min-h-11 items-center gap-1.5 rounded-full pr-4 pl-2.5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50",
              on ? activeClass : inactiveClass
            )}
          >
            <SymbolIcon name={preferenceIcon(kind, codeId, name)} size={22} />
            {name}
            {on && <Check className="-mr-1 h-4 w-4" strokeWidth={2.5} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
