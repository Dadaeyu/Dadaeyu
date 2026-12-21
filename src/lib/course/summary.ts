// 코스 요약(판단 우선) 도우미 — 순수 함수(테스트에서 직접 import).
// 이미 불러온 데이터(장소 좌표 + tb_place_barrierfree 원문)만으로 계산한다. 값이 없으면 "미확인"이지
// "없음"이 아니다 — 확인되지 않은 접근성을 있는 것처럼 보이게 하지 않는다.
import {
  evaluateAccessibilityNeeds,
  type AccessibilityNeedStatus
} from "../chat/accessibilityEvidence.ts";
import { buildCourseLegs, type CourseLeg, type LegStop } from "./transit.ts";

/** 요약 판정에 쓰는 tb_place_barrierfree 원문 컬럼(이동 경로 + 화장실). */
export const COURSE_ACCESS_FIELDS = [
  "restroom",
  "wheelchair",
  "publictransport",
  "route",
  "exit",
  "elevator"
] as const;

export type CourseAccessFieldKey = (typeof COURSE_ACCESS_FIELDS)[number];
export type CourseAccessFields = Partial<Record<CourseAccessFieldKey, string | null>>;

export type StopVerdict = "confirmed" | "partial" | "restricted" | "unknown";

export interface StopAccessibility {
  /** 단차 없는 이동(출입구·접근로·엘리베이터) */
  stepFree: AccessibilityNeedStatus;
  /** 장애인 화장실 */
  toilet: AccessibilityNeedStatus;
  verdict: StopVerdict;
}

const UNKNOWN_STOP: StopAccessibility = {
  stepFree: "unknown",
  toilet: "unknown",
  verdict: "unknown"
};

/** 장소 한 곳의 이동·화장실 확인 상태. 무장애 정보 행이 없으면 둘 다 미확인. */
export function evaluateStopAccessibility(
  fields: CourseAccessFields | null | undefined
): StopAccessibility {
  if (!fields) return UNKNOWN_STOP;
  const [stepFree, toilet] = evaluateAccessibilityNeeds({ metadata: { accessibility: fields } }, [
    "step_free",
    "accessible_toilet"
  ]).map((e) => e.status);
  const verdict: StopVerdict =
    stepFree === "restricted" || toilet === "restricted"
      ? "restricted"
      : stepFree === "confirmed" && toilet === "confirmed"
        ? "confirmed"
        : stepFree === "confirmed" || toilet === "confirmed"
          ? "partial"
          : "unknown";
  return { stepFree, toilet, verdict };
}

export const STOP_VERDICT_LABEL: Record<StopVerdict, string> = {
  confirmed: "이동·화장실 확인",
  partial: "일부 확인",
  restricted: "제한 정보 있음",
  unknown: "접근성 미확인"
};

const NEED_STATUS_SPOKEN: Record<AccessibilityNeedStatus, string> = {
  confirmed: "확인됨",
  restricted: "제한 정보 있음",
  unknown: "미확인"
};

/** 타임라인 행 읽기 문구에 덧붙이는 접근성 요약. */
export function stopAccessibilitySpokenLabel(access: StopAccessibility): string {
  return `단차 없는 이동 ${NEED_STATUS_SPOKEN[access.stepFree]}, 장애인 화장실 ${NEED_STATUS_SPOKEN[access.toilet]}`;
}

export interface SummaryStop extends LegStop {
  access?: StopAccessibility | null;
}

export interface CourseSummary {
  stopCount: number;
  dayCount: number;
  /** 같은 Day 안 연속 장소 사이 직선거리 합(m). 구간이 하나도 없으면 null. */
  totalStraightM: number | null;
  longestLeg: (CourseLeg & { day: number }) | null;
  /** 단차 없는 이동이 확인된 장소 수 — "확인된 곳 n/N" 의 n */
  stepFreeConfirmed: number;
  toiletConfirmed: number;
  restrictedCount: number;
  /** 접근성 정보를 아직 못 받은 장소가 있으면 false(로딩 중) */
  accessLoaded: boolean;
  verdict: "all-confirmed" | "needs-check" | null;
}

export const COURSE_VERDICT_TEXT = {
  "all-confirmed": "휠체어 이동 정보가 모두 확인된 코스",
  "needs-check": "일부 장소는 접근성 확인 필요"
} as const;

/**
 * 코스 요약 — 장소 수·일수·직선거리 합·가장 긴 구간·접근성 확인 수와 한 줄 판정.
 * 구간은 Day 를 넘어 잇지 않는다(숙소에서 다시 출발하므로). access 가 undefined 면 아직 불러오는 중.
 */
export function summarizeCourse(days: readonly { day: number; places: SummaryStop[] }[]) {
  let stopCount = 0;
  let totalStraightM = 0;
  let legCount = 0;
  let longestLeg: CourseSummary["longestLeg"] = null;
  let stepFreeConfirmed = 0;
  let toiletConfirmed = 0;
  let restrictedCount = 0;
  let accessLoaded = true;
  for (const d of days) {
    stopCount += d.places.length;
    for (const leg of buildCourseLegs(d.places)) {
      legCount += 1;
      totalStraightM += leg.straightDistanceM;
      if (!longestLeg || leg.straightDistanceM > longestLeg.straightDistanceM) {
        longestLeg = { ...leg, day: d.day };
      }
    }
    for (const p of d.places) {
      if (p.access === undefined) {
        accessLoaded = false;
        continue;
      }
      const a = p.access ?? UNKNOWN_STOP;
      if (a.stepFree === "confirmed") stepFreeConfirmed += 1;
      if (a.toilet === "confirmed") toiletConfirmed += 1;
      if (a.verdict === "restricted") restrictedCount += 1;
    }
  }
  const verdict: CourseSummary["verdict"] =
    stopCount === 0 || !accessLoaded
      ? null
      : stepFreeConfirmed === stopCount && restrictedCount === 0
        ? "all-confirmed"
        : "needs-check";
  const summary: CourseSummary = {
    stopCount,
    dayCount: days.filter((d) => d.places.length > 0).length,
    totalStraightM: legCount > 0 ? totalStraightM : null,
    longestLeg,
    stepFreeConfirmed,
    toiletConfirmed,
    restrictedCount,
    accessLoaded,
    verdict
  };
  return summary;
}
