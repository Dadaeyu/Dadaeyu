"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronRight, HelpCircle, Phone, Radio, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import {
  computeVisitVerdict,
  expandCompactAccess,
  formatSourceDate,
  VERDICT_STATUS_WORD,
  buildAccessFactsFromGroups,
  type CompactAccess,
  type VerdictChipStatus,
  type VisitVerdict,
  type VisitVerdictLevel
} from "@/lib/place/accessVerdict";
import {
  formatReportAge,
  LIVE_STATUS_TYPES,
  PLACE_REPORT_TYPE_LABELS,
  type PublicPlaceReport
} from "@/lib/place/placeStatusReports";
import { getHomeOpenStatus } from "@/features/home/homeVerdict";

// ── 공통 상태 스타일 (판단 카드 · 결과 행 배지가 같은 문법을 쓴다) ──────────────

const LEVEL_STYLE: Record<
  VisitVerdictLevel,
  { card: string; title: string; icon: SymbolIconName; badge: string; BadgeIcon: LucideIcon }
> = {
  ok: {
    card: "bg-accent-soft",
    title: "text-accent-soft-foreground",
    icon: "wheelchair",
    badge: "bg-accent-soft text-accent-soft-foreground",
    BadgeIcon: Check
  },
  check: {
    card: "bg-gold-50",
    title: "text-gold-800 dark:text-gold-200",
    icon: "warning",
    badge: "bg-gold-50 text-gold-800 dark:text-gold-200",
    BadgeIcon: AlertTriangle
  },
  unknown: {
    card: "bg-surface",
    title: "text-ink",
    icon: "search",
    badge: "bg-surface text-steel",
    BadgeIcon: HelpCircle
  }
};

const CHIP_STYLE: Record<VerdictChipStatus, { Icon: LucideIcon; icon: string }> = {
  ok: { Icon: Check, icon: "bg-accent text-accent-foreground" },
  caution: { Icon: AlertTriangle, icon: "bg-gold-500 text-white" },
  no: { Icon: X, icon: "bg-red-500 text-white" },
  unknown: { Icon: HelpCircle, icon: "bg-hairline text-steel" }
};

/** 결과 행용 작은 판정 배지 — 상세의 방문 판단 카드와 같은 규칙·색. */
export function VisitVerdictBadge({
  access,
  isKakao,
  needIds
}: {
  access: CompactAccess | undefined;
  isKakao: boolean;
  needIds: readonly string[];
}) {
  const verdict = useMemo(
    () =>
      isKakao
        ? null
        : access
          ? computeVisitVerdict(expandCompactAccess(access), needIds)
          : undefined,
    [access, isKakao, needIds]
  );
  if (verdict === undefined) return null;
  const level: VisitVerdictLevel = verdict?.level ?? "unknown";
  const style = LEVEL_STYLE[level];
  const label = verdict?.shortTitle ?? "정보 미확인";
  return (
    <span
      className={`text-caption inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold ${style.badge}`}
    >
      <style.BadgeIcon className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
      {label}
    </span>
  );
}

/** 결과 행 낭독용 판정 문구 (배지와 같은 값) */
export function getVisitVerdictSpeech(
  access: CompactAccess | undefined,
  isKakao: boolean,
  needIds: readonly string[]
): string | null {
  if (isKakao) return "접근성 정보 미확인";
  if (!access) return null;
  return computeVisitVerdict(expandCompactAccess(access), needIds).shortTitle;
}

// ── 시민 제보(최근) ──────────────────────────────────────────────────────

type ReportsState = { contentId: string; reports: PublicPlaceReport[]; now: number } | null;

function useFreshLiveReports(contentId: string | null) {
  const [state, setState] = useState<ReportsState>(null);
  useEffect(() => {
    if (!contentId) return;
    const controller = new AbortController();
    fetch(`/api/places/reports?contentId=${encodeURIComponent(contentId)}`, {
      signal: controller.signal
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { reports?: PublicPlaceReport[] } | null) => {
        setState({
          contentId,
          reports: Array.isArray(json?.reports) ? json.reports : [],
          now: Date.now()
        });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [contentId]);
  if (!contentId || state?.contentId !== contentId) return { reports: [], now: 0 };
  return {
    reports: state.reports.filter(
      (report) => report.freshness === "fresh" && LIVE_STATUS_TYPES.includes(report.type)
    ),
    now: state.now
  };
}

// ── 방문 판단 카드 ───────────────────────────────────────────────────────

export type VisitVerdictCardProps = {
  contentId: string;
  isKakao: boolean;
  accessibility: { category: string; items: { label: string; text: string }[] }[];
  needIds: readonly string[];
  sourceUpdatedAt?: string | null;
  useTime?: string | null;
  restDate?: string | null;
  phoneHref: string | null;
  easyMode: boolean;
  /** "현장 제보 보기" — 실시간 상황 섹션으로 이동 */
  onShowReports?: () => void;
};

export default function VisitVerdictCard({
  contentId,
  isKakao,
  accessibility,
  needIds,
  sourceUpdatedAt,
  useTime,
  restDate,
  phoneHref,
  easyMode,
  onShowReports
}: VisitVerdictCardProps) {
  const baseVerdict: VisitVerdict = useMemo(
    () => computeVisitVerdict(isKakao ? {} : buildAccessFactsFromGroups(accessibility), needIds),
    [accessibility, isKakao, needIds]
  );
  const { reports, now } = useFreshLiveReports(isKakao ? null : contentId);
  const latestReport = reports[0] ?? null;

  // 최근 시민 제보(공사·시설 이용 불가·임시 휴무)가 있으면 자료상 "가능"이어도 확인이 필요하다.
  const level: VisitVerdictLevel =
    baseVerdict.level === "ok" && latestReport ? "check" : baseVerdict.level;
  const title = level === baseVerdict.level ? baseVerdict.title : "조건 확인 필요";
  const style = LEVEL_STYLE[level];

  const basisText = isKakao
    ? "다대유 미등록 장소 · 접근성 자료 없음"
    : baseVerdict.basis === "needs"
      ? `내 필요 기준 · ${baseVerdict.needLabels.join(", ")}`
      : "저장된 필요 없음 · 휠체어 기본 접근 기준";

  const sourceDate = formatSourceDate(sourceUpdatedAt);
  const sourceText = isKakao
    ? "카카오 장소 정보"
    : `한국관광공사 자료${sourceDate ? ` ${sourceDate}` : ""} 기준`;
  // 오늘 운영 상태 — 구역별로 휴무·시간이 다르게 적힌 자료("[동원] 매주 월요일 [서원] 매주 화요일")는
  // 장소 전체가 쉬는지 특정할 수 없어 표시하지 않는다(일부 구역 휴무를 "정기 휴무"로 단정하지 않기).
  const openStatus = useMemo(() => {
    if (isKakao || (!useTime && !restDate)) return null;
    const sectioned = (text: string | null | undefined) =>
      (text?.match(/\[[^\]]+\]/g) ?? []).length > 1;
    if (sectioned(restDate)) return null;
    return getHomeOpenStatus({ hours: useTime ?? null, restDate: restDate ?? null }, new Date());
  }, [isKakao, useTime, restDate]);

  const reportText = latestReport
    ? `${PLACE_REPORT_TYPE_LABELS[latestReport.type]} · ${formatReportAge(latestReport.createdAt, now)}`
    : null;

  const speech = [
    `방문 판단, ${title}`,
    basisText,
    ...baseVerdict.chips.map((chip) => chip.spoken),
    baseVerdict.reason ? `${baseVerdict.reason.label}, ${baseVerdict.reason.text}` : null,
    reportText
      ? `최근 시민 제보, ${reportText}${reports.length > 1 ? `, 외 ${reports.length - 1}건` : ""}`
      : null,
    sourceText,
    openStatus?.label ?? null
  ]
    .filter(Boolean)
    .join(". ");

  const showActions =
    level !== "ok" && (Boolean(phoneHref) || (!isKakao && Boolean(onShowReports)));
  const actionClass =
    "pressable bg-elevated text-ink focus-visible:ring-ring text-label flex min-h-11 flex-1 basis-[7.5rem] items-center justify-center gap-1.5 rounded-xl px-3 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none";

  return (
    <section
      aria-labelledby="place-verdict-title"
      className={`mt-3 overflow-hidden rounded-2xl ${style.card}`}
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          <SymbolIcon name={style.icon} size={easyMode ? 48 : 40} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h3
              id="place-verdict-title"
              data-speakable="true"
              data-speak-text={speech}
              tabIndex={0}
              className={`break-keep ${style.title} ${easyMode ? "text-title" : "text-heading"}`}
            >
              {title}
            </h3>
            <p
              className={`text-steel mt-0.5 break-keep ${easyMode ? "text-body" : "text-caption"}`}
            >
              {basisText}
            </p>
          </div>
        </div>

        {!isKakao && baseVerdict.chips.length > 0 ? (
          <ul
            aria-label="판단 근거"
            className={`mt-3 grid gap-1.5 ${easyMode ? "grid-cols-1" : "grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]"}`}
          >
            {baseVerdict.chips.map((chip) => {
              const chipStyle = CHIP_STYLE[chip.status];
              return (
                <li
                  key={chip.key}
                  aria-label={chip.spoken}
                  className={`bg-elevated flex min-h-10 items-center gap-2 rounded-xl px-2.5 py-2 ${easyMode ? "text-body" : "text-label"}`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${chipStyle.icon}`}
                  >
                    <chipStyle.Icon className="h-3 w-3" strokeWidth={3} />
                  </span>
                  <span
                    aria-hidden="true"
                    className={`min-w-0 flex-1 truncate font-semibold ${chip.status === "unknown" ? "text-steel" : "text-ink"}`}
                  >
                    {chip.label}
                  </span>
                  {chip.status !== "ok" ? (
                    <span aria-hidden="true" className="text-steel text-caption shrink-0">
                      {VERDICT_STATUS_WORD[chip.status]}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}

        {baseVerdict.reason && !isKakao ? (
          <p
            className={`text-slate mt-2.5 break-keep ${easyMode ? "text-body" : "text-label font-normal"}`}
          >
            <span className="text-ink font-semibold">{baseVerdict.reason.label}</span>
            <span aria-hidden="true" className="text-mute mx-1">
              ·
            </span>
            {baseVerdict.reason.text}
          </p>
        ) : null}

        {latestReport ? (
          <button
            type="button"
            onClick={onShowReports}
            className="pressable mt-3 flex min-h-11 w-full items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-left text-red-800 dark:bg-red-900/30 dark:text-red-200"
          >
            <Radio className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            <span className={`min-w-0 flex-1 ${easyMode ? "text-body" : "text-label"}`}>
              <span className="font-semibold">최근 시민 제보</span>
              <span aria-hidden="true" className="mx-1 opacity-60">
                ·
              </span>
              <span className="tabular">{reportText}</span>
              {reports.length > 1 ? (
                <span className="tabular"> 외 {reports.length - 1}건</span>
              ) : null}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        ) : null}

        <p
          className={`text-steel mt-3 flex flex-wrap items-center gap-x-1.5 ${easyMode ? "text-body" : "text-caption"}`}
        >
          <span className="tabular">{sourceText}</span>
          {openStatus ? (
            <>
              <span aria-hidden="true" className="text-mute">
                ·
              </span>
              <span
                className={`tabular font-semibold ${openStatus.state === "open" || openStatus.state === "always" ? "text-accent-soft-foreground" : "text-ink"}`}
              >
                {openStatus.label}
              </span>
            </>
          ) : null}
        </p>

        {showActions ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {phoneHref ? (
              <a href={phoneHref} className={actionClass}>
                <Phone className="h-4 w-4" aria-hidden="true" />
                전화로 확인
              </a>
            ) : null}
            {!isKakao && onShowReports ? (
              <button type="button" onClick={onShowReports} className={actionClass}>
                <Radio className="h-4 w-4" aria-hidden="true" />
                현장 제보 보기
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
