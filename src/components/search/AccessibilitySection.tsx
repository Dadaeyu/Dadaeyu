"use client";

import { useState } from "react";
import {
  Accessibility,
  AlertTriangle,
  Baby,
  Check,
  ChevronDown,
  Ear,
  Eye,
  Info,
  X,
  type LucideIcon
} from "lucide-react";

const CATEGORY_ICON: Record<string, LucideIcon> = {
  보행: Accessibility,
  시각: Eye,
  청각: Ear,
  영유아: Baby
};

/** 한 그룹에서 처음에 보여줄 항목 수 — 나머지는 "N개 더보기"로 펼친다. */
const VISIBLE_ITEM_COUNT = 4;

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/_/g, " · ")
    .trim();
}

type ItemStatus = "ok" | "caution" | "no" | "info";

// 자료 문구에서 상태를 보수적으로 추정한다 — 확실한 신호가 없으면 중립(info)으로 둔다.
// 아이콘은 훑어보기용 보조 표시일 뿐이고, 판단 근거인 원문은 항상 옆에 그대로 보여준다.
export function classifyAccessibilityText(text: string): ItemStatus {
  if (
    /불가|미설치|미운영|없음|어려움|어렵|제한/.test(text) &&
    !/턱(이)? 없|단차(가)? 없/.test(text)
  ) {
    return "no";
  }
  if (/일부|구간|경사|단차|흙|자갈|좁|협소|문의|사전 ?예약|계단/.test(text)) return "caution";
  if (/있음|가능|설치|구비|운영|대여|비치|없어/.test(text)) return "ok";
  return "info";
}

const STATUS_STYLE: Record<ItemStatus, { icon: LucideIcon; label: string; className: string }> = {
  ok: { icon: Check, label: "가능", className: "bg-accent-soft text-accent-soft-foreground" },
  caution: {
    icon: AlertTriangle,
    label: "주의",
    className: "bg-gold-50 text-gold-700 dark:text-gold-300"
  },
  no: {
    icon: X,
    label: "불가",
    className: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300"
  },
  info: { icon: Info, label: "참고", className: "bg-surface text-steel" }
};

// 카테고리 아이콘 틴트 — 홈 퀵메뉴와 같은 48px 틴트 사각 문법(여기선 40px).
const CATEGORY_TONE: Record<string, string> = {
  보행: "bg-accent-soft text-accent-soft-foreground",
  시각: "bg-navy-50 text-navy-500 dark:text-navy-300",
  청각: "bg-gold-50 text-gold-600 dark:text-gold-300",
  영유아: "bg-red-50 text-red-500 dark:bg-red-900/30 dark:text-red-300"
};

// 관광지 상세 패널의 접근성 정보 — 카테고리(보행/시각/청각/영유아)별로 항목을 한 줄씩
// [상태 배지(아이콘+글자)] 라벨 · 내용 형태로 보여줘 훑어보기 쉽게 한다. 항목이 많으면 그룹별로 접는다.
export default function AccessibilitySection({
  groups
}: {
  groups: { category: string; items: { label: string; text: string }[] }[];
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  return (
    <section aria-labelledby="place-accessibility-title">
      <h3 id="place-accessibility-title" className="text-ink text-heading mb-3">
        접근성
      </h3>
      <div className="space-y-5">
        {groups.map((group) => {
          const Icon = CATEGORY_ICON[group.category] ?? Info;
          const isOpen = expanded[group.category] ?? false;
          const hiddenCount = Math.max(0, group.items.length - VISIBLE_ITEM_COUNT);
          const visibleItems = isOpen ? group.items : group.items.slice(0, VISIBLE_ITEM_COUNT);
          const groupLabel = [
            `${group.category} 접근성 ${group.items.length}개 항목`,
            group.items.map((item) => item.label).join(", ")
          ].join(", ");

          return (
            <div key={group.category}>
              <p
                className="text-ink text-subheading flex items-center gap-2.5"
                data-speakable="true"
                tabIndex={0}
                aria-label={groupLabel}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${CATEGORY_TONE[group.category] ?? "bg-surface text-steel"}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {group.category}
                <span className="text-steel text-label tabular">{group.items.length}</span>
              </p>
              <ul className="divide-hairline-soft mt-1 divide-y">
                {visibleItems.map((item, index) => {
                  const text = stripHtml(item.text);
                  const status = STATUS_STYLE[classifyAccessibilityText(text)];
                  const StatusIcon = status.icon;
                  return (
                    <li
                      key={`${item.label}-${index}`}
                      data-speakable
                      className="flex items-start gap-3 py-3"
                    >
                      <p
                        className="min-w-0 flex-1 break-keep"
                        tabIndex={0}
                        aria-label={`${item.label}: ${text}`}
                      >
                        <span className="text-ink text-body block font-semibold">{item.label}</span>
                        <span className="text-steel text-label mt-0.5 block">{text}</span>
                      </p>
                      <span
                        aria-hidden="true"
                        className={`text-caption mt-0.5 inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 font-bold ${status.className}`}
                      >
                        <StatusIcon className="h-3 w-3" strokeWidth={2.5} />
                        {status.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {hiddenCount > 0 && (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpanded((prev) => ({ ...prev, [group.category]: !isOpen }))}
                  className="pressable bg-surface text-ink text-label flex min-h-11 w-full items-center justify-center gap-0.5 rounded-xl font-semibold"
                >
                  {isOpen ? "접기" : `${hiddenCount}개 더보기`}
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
