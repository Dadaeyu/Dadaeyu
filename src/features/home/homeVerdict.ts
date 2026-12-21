import {
  HOME_NEED_OPTIONS,
  getConfirmedHomeEvidenceForNeeds,
  getHomeEvidenceStatus,
  sortHomeEvidenceForNeeds,
  summarizeVisitInfo,
  type HomeAccessibilityEvidence,
  type HomeNeedId,
  type HomePlace,
  type RankedHomePlace
} from "./homeData.ts";
import { summarizeHomeEvidence } from "./homePresentation.ts";

/**
 * 홈 "지금 갈 만한 곳" 카드의 판단 배지.
 * 공개 데이터(무장애 근거·운영시간·휴무일)에 적힌 것만으로 판단하고, 적혀 있지 않은 사실은 만들지 않는다.
 * - go: 편의 근거가 확인되고, 오늘 휴무가 아니며, 운영시간이 확인된 곳
 * - check: 근거나 운영 정보 중 일부만 확인됐거나, 오늘 휴무·운영 종료로 보이는 곳
 * - unknown: 편의 근거와 운영 정보가 모두 없는 곳
 */
export type HomeVerdictTone = "go" | "check" | "unknown";

export const HOME_VERDICT_LABELS: Record<HomeVerdictTone, string> = {
  go: "오늘 방문 가능",
  check: "조건 확인 필요",
  unknown: "정보 미확인"
};

export type HomeOpenStatus =
  | { state: "open"; label: string }
  | { state: "before_open"; label: string }
  | { state: "closed_for_day"; label: string }
  | { state: "closed_today"; label: string }
  | { state: "always"; label: string };

export interface HomePlaceVerdict {
  tone: HomeVerdictTone;
  label: string;
  /** 근거 한 줄(확인된 조건·편의 정보). 없으면 null. */
  evidence: string | null;
  /** 오늘 운영 상태(시간을 하나로 특정할 수 있을 때만). */
  openStatus: HomeOpenStatus | null;
  /** 운영 상태를 특정하지 못했을 때 보여 줄 운영 요약(원문 기반). */
  visitInfo: string | null;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;
const TIME_RANGE_PATTERN = /(\d{1,2}):(\d{2})\s*[~～-]\s*(\d{1,2}):(\d{2})/gu;

/**
 * 휴무일 원문이 오늘(요일)을 정기 휴무로 적고 있는지.
 * "매월 첫째 월요일"처럼 주기가 있는 휴무는 오늘인지 확정할 수 없으므로 null.
 */
export function isHomePlaceClosedToday(
  restDate: string | null | undefined,
  now: Date
): boolean | null {
  const text = restDate?.replace(/\s+/g, " ").trim();
  if (!text) return null;
  if (/연중\s*무휴|휴무\s*(?:일\s*)?없음|없음/u.test(text)) return false;
  const day = WEEKDAYS[now.getDay()];
  const mentionsToday = new RegExp(`${day}요일`, "u").test(text);
  if (!mentionsToday) {
    // 요일이 하나라도 적혀 있으면 오늘은 정기 휴무가 아니다. 요일이 없으면(명절·공휴일만) 판단 보류.
    return /[일월화수목금토]요일/u.test(text) ? false : null;
  }
  if (/(첫째|둘째|셋째|넷째|다섯째|마지막|격주|\d\s*,?\s*\d?\s*째)/u.test(text)) return null;
  return true;
}

function toMinutes(hour: string, minute: string) {
  const h = Number(hour);
  const m = Number(minute);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 24 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

function formatClock(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/**
 * 오늘 운영 상태. 운영시간에 시간대가 정확히 하나만 적혀 있을 때만 지금 열려 있는지 판단한다
 * (계절·요일별로 시간이 여러 개면 원문 요약으로 대신한다).
 */
export function getHomeOpenStatus(
  place: Pick<HomePlace, "hours" | "restDate">,
  now: Date
): HomeOpenStatus | null {
  const closedToday = isHomePlaceClosedToday(place.restDate, now);
  if (closedToday) return { state: "closed_today", label: "오늘 정기 휴무" };

  const hours = place.hours
    ?.replace(/\[[^\]]+\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!hours) return null;
  if (/상시\s*(?:개방|운영|이용)|24\s*시간/u.test(hours)) {
    return { state: "always", label: "상시 운영" };
  }

  const ranges = [
    ...new Set([...hours.matchAll(TIME_RANGE_PATTERN)].map((match) => match.slice(1, 5).join(":")))
  ].flatMap((range) => {
    const [startHour, startMinute, endHour, endMinute] = range.split(":");
    const start = toMinutes(startHour, startMinute);
    const end = toMinutes(endHour, endMinute);
    return start !== null && end !== null && end > start ? [{ start, end }] : [];
  });
  if (!ranges.length) return null;

  // 시간대가 여러 개(계절·요일별)여도 가장 이른 개장 전·가장 늦은 마감 후는 확실하다.
  const current = now.getHours() * 60 + now.getMinutes();
  const earliestStart = Math.min(...ranges.map((range) => range.start));
  const latestEnd = Math.max(...ranges.map((range) => range.end));
  if (current >= latestEnd) return { state: "closed_for_day", label: "오늘 운영 종료" };
  if (ranges.length !== 1) return null;
  if (current < earliestStart) {
    return { state: "before_open", label: `${formatClock(earliestStart)}에 문 열어요` };
  }
  return { state: "open", label: `운영 중 · ${formatClock(latestEnd)}까지` };
}

export function getPlaceDisplayFact(
  place: RankedHomePlace,
  selectedNeedIds: readonly HomeNeedId[],
  cardIndex: number
) {
  const confirmedEvidence = getConfirmedHomeEvidenceForNeeds(place, selectedNeedIds);
  const hasStrictCondition = selectedNeedIds.length > 0;
  const evidencePool = hasStrictCondition ? confirmedEvidence : place.accessibility;
  const sortedEvidence = sortHomeEvidenceForNeeds(evidencePool, selectedNeedIds).filter(
    (item) => getHomeEvidenceStatus(item) === "available"
  );
  const matchedNeedLabels = place.matchedNeedIds.flatMap((needId) => {
    const option = HOME_NEED_OPTIONS.find((candidate) => candidate.id === needId);
    return option ? [option.label] : [];
  });
  const evidenceIndex = selectedNeedIds.length
    ? 0
    : cardIndex % Math.max(Math.min(sortedEvidence.length, 3), 1);
  const evidence = sortedEvidence[evidenceIndex];

  if (evidence) {
    return {
      confirmed: true,
      label: matchedNeedLabels.length ? "확인된 조건" : getEvidenceLabel(evidence),
      title: matchedNeedLabels.length ? matchedNeedLabels.join(" · ") : evidence.label,
      detail: matchedNeedLabels.length
        ? `${evidence.label}: ${summarizeHomeEvidence(evidence.value)}`
        : summarizeHomeEvidence(evidence.value)
    };
  }

  const visitInfo = summarizeVisitInfo(place);
  if (visitInfo) {
    return {
      confirmed: false,
      label: "운영 정보",
      title: visitInfo,
      detail: "방문 전 당일 운영 여부를 확인해 주세요."
    };
  }

  if (place.address) {
    return {
      confirmed: false,
      label: "주소 정보",
      title: "주소 확인 가능",
      detail: place.address
    };
  }

  return {
    confirmed: false,
    label: "방문 전 확인",
    title: "상세 정보 확인 필요",
    detail: "상세 화면에서 운영과 편의 정보를 확인해 주세요."
  };
}

export function getHomePlaceVerdict(
  place: RankedHomePlace,
  selectedNeedIds: readonly HomeNeedId[],
  cardIndex: number,
  now: Date | null
): HomePlaceVerdict {
  const fact = getPlaceDisplayFact(place, selectedNeedIds, cardIndex);
  const openStatus = now ? getHomeOpenStatus(place, now) : null;
  const visitInfo = summarizeVisitInfo(place);
  const evidence = fact.confirmed
    ? fact.label === "확인된 조건"
      ? `${fact.title} 확인 · ${fact.detail}`
      : `${fact.title}: ${fact.detail}`
    : null;
  // "시설별 상이"처럼 시각이 없는 운영 문구는 운영 확인으로 보지 않는다.
  const hasHours = /\d{1,2}:\d{2}|상시\s*(?:개방|운영|이용)|24\s*시간/u.test(place.hours ?? "");
  const closedToday = now ? isHomePlaceClosedToday(place.restDate, now) : null;
  const restKnownOpen = closedToday === false || openStatus?.state === "always";

  let tone: HomeVerdictTone;
  if (!fact.confirmed && !hasHours && !place.restDate) {
    tone = "unknown";
  } else if (
    fact.confirmed &&
    hasHours &&
    restKnownOpen &&
    openStatus?.state !== "closed_for_day" &&
    openStatus?.state !== "closed_today"
  ) {
    tone = "go";
  } else {
    tone = "check";
  }

  return {
    tone,
    label: HOME_VERDICT_LABELS[tone],
    evidence,
    openStatus,
    visitInfo
  };
}

export function getEvidenceLabel(evidence: HomeAccessibilityEvidence) {
  if (
    [
      "braile_block",
      "audio_guide",
      "guide_human",
      "big_print",
      "braile_promotion",
      "guide_system",
      "blind_handicap_etc"
    ].includes(evidence.key)
  ) {
    return "시각 지원";
  }
  if (
    ["sign_guide", "video_guide", "hearing_room", "hearing_handicap_etc"].includes(evidence.key)
  ) {
    return "청각 지원";
  }
  if (
    ["stroller", "lactation_room", "baby_spare_chair", "infants_family_etc"].includes(evidence.key)
  ) {
    return "동반 편의";
  }
  if (evidence.key === "parking") return "주차 정보";
  if (evidence.key === "restroom") return "화장실 정보";
  return "이동·편의 정보";
}
