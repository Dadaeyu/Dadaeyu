// 장소 "방문 판단" 공용 로직 — 지도 상세의 방문 판단 카드, 검색 결과 행 배지, /api/search 의
// 행별 접근성 요약이 모두 이 파일을 쓴다(같은 장소가 목록과 상세에서 다른 판정을 받지 않도록).
//
// 원칙: 자료(tb_place_barrierfree 원문)에 있는 것만 근거로 삼는다. 확실한 신호가 없으면
// "확인됨"으로 올리지 않고, 항목이 없으면 "정보 없음"으로 둔다. 판정은 보수적으로 내린다.

import { ACCESSIBILITY_GROUPS } from "./accessibilityFields.ts";

export type AccessTextStatus = "ok" | "caution" | "no" | "info";

// 자료 문구에서 상태를 보수적으로 추정한다 — 확실한 신호가 없으면 중립(info)으로 둔다.
export function classifyAccessibilityText(text: string): AccessTextStatus {
  if (
    /불가|미설치|미운영|없음|어려움|어렵|제한/.test(text) &&
    !/턱(이)? ?없|단차(가)? ?없/.test(text)
  ) {
    return "no";
  }
  if (/일부|구간|경사|단차|흙|자갈|좁|협소|문의|사전 ?예약|계단|턱(이)? ?있/.test(text)) {
    return "caution";
  }
  if (/있음|가능|설치|구비|운영|대여|비치|없어|턱(이)? ?없|단차(가)? ?없/.test(text)) return "ok";
  return "info";
}

/** 판단 칩 하나가 보는 사실(원본 필드 묶음) */
export const ACCESS_FACT_KEYS = [
  "entrance",
  "route",
  "restroom",
  "elevator",
  "parking",
  "stroller",
  "visual",
  "hearing",
  "family",
  "guide"
] as const;
export type AccessFactKey = (typeof ACCESS_FACT_KEYS)[number];
export type AccessFactStatus = "ok" | "caution" | "no";
export type AccessFact = { status: AccessFactStatus; text?: string };
export type AccessFacts = Partial<Record<AccessFactKey, AccessFact>>;
/** /api/search 행에 붙는 작은 요약 — 상태 값만(원문 없음). 빈 객체 = 접근성 자료 없음. */
export type CompactAccess = Partial<Record<AccessFactKey, AccessFactStatus>>;

// TourAPI 는 route/publictransport 라벨이 뒤바뀌어 오기도 해서, 두 필드 중 "접근로" 내용(출입구까지
// 길·경사·턱)을 담은 쪽만 접근로 근거로 쓴다. 노선·정류장 안내는 접근로 판단에 쓰지 않는다.
const ROUTE_CUE = /출입구|접근로|평지|평탄|경사|계단|턱|단차|흙|자갈|보도|진입|휠체어/;

type FactSource = { fields: readonly string[]; combine: "worst" | "best"; cue?: RegExp };

const FACT_SOURCES: Record<AccessFactKey, FactSource> = {
  entrance: { fields: ["exit"], combine: "worst" },
  route: { fields: ["route", "publictransport"], combine: "worst", cue: ROUTE_CUE },
  restroom: { fields: ["restroom"], combine: "worst" },
  elevator: { fields: ["elevator"], combine: "worst" },
  parking: { fields: ["parking"], combine: "worst" },
  stroller: { fields: ["stroller"], combine: "worst" },
  visual: {
    fields: [
      "braileblock",
      "helpdog",
      "guidehuman",
      "audioguide",
      "bigprint",
      "brailepromotion",
      "guidesystem",
      "blindhandicapetc"
    ],
    combine: "best"
  },
  hearing: {
    fields: ["signguide", "videoguide", "hearingroom", "hearinghandicapetc"],
    combine: "best"
  },
  family: { fields: ["lactationroom", "babysparechair", "infantsfamilyetc"], combine: "best" },
  guide: { fields: ["guidehuman", "helpdog"], combine: "best" }
};

const SEVERITY: Record<AccessFactStatus, number> = { no: 3, caution: 2, ok: 1 };

function cleanText(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/_/g, " · ")
    .replace(/\s+/g, " ")
    .trim();
}

function toFactStatus(text: string): AccessFactStatus {
  const status = classifyAccessibilityText(text);
  // 신호가 애매한 문구(info)는 "확인됨"으로 올리지 않고 "조건 있음"으로 둔다.
  return status === "info" ? "caution" : status;
}

/** 원본 필드(key=tb_place_barrierfree 컬럼명) 목록 → 판단용 사실 */
export function buildAccessFacts(entries: readonly { key: string; text: string }[]): AccessFacts {
  const byKey = new Map<string, string>();
  for (const entry of entries) {
    const text = typeof entry.text === "string" ? cleanText(entry.text) : "";
    if (text) byKey.set(entry.key, text);
  }
  const facts: AccessFacts = {};
  for (const factKey of ACCESS_FACT_KEYS) {
    const source = FACT_SOURCES[factKey];
    let chosen: AccessFact | null = null;
    for (const field of source.fields) {
      const text = byKey.get(field);
      if (!text || (source.cue && !source.cue.test(text))) continue;
      const status = toFactStatus(text);
      const better =
        !chosen ||
        (source.combine === "worst"
          ? SEVERITY[status] > SEVERITY[chosen.status]
          : SEVERITY[status] < SEVERITY[chosen.status]);
      if (better) chosen = { status, text };
    }
    if (chosen) facts[factKey] = chosen;
  }
  return facts;
}

/** tb_place_barrierfree row → 판단용 사실 */
export function buildAccessFactsFromRow(row: Record<string, unknown>): AccessFacts {
  return buildAccessFacts(
    Object.entries(row).flatMap(([key, value]) =>
      typeof value === "string" ? [{ key, text: value }] : []
    )
  );
}

const FIELD_KEY_BY_GROUP_LABEL = new Map<string, string>(
  ACCESSIBILITY_GROUPS.flatMap((group) =>
    group.fields.map((field) => [`${group.category}:${field.label}`, field.key] as const)
  )
);

/** /api/tourism/detail 의 accessibility 그룹(라벨 기준) → 판단용 사실 */
export function buildAccessFactsFromGroups(
  groups: readonly { category: string; items: readonly { label: string; text: string }[] }[]
): AccessFacts {
  return buildAccessFacts(
    groups.flatMap((group) =>
      group.items.flatMap((item) => {
        const key = FIELD_KEY_BY_GROUP_LABEL.get(`${group.category}:${item.label}`);
        return key ? [{ key, text: item.text }] : [];
      })
    )
  );
}

export function compactAccessFacts(facts: AccessFacts): CompactAccess {
  const compact: CompactAccess = {};
  for (const key of ACCESS_FACT_KEYS) {
    const fact = facts[key];
    if (fact) compact[key] = fact.status;
  }
  return compact;
}

export function expandCompactAccess(compact: CompactAccess): AccessFacts {
  const facts: AccessFacts = {};
  for (const key of ACCESS_FACT_KEYS) {
    const status = compact[key];
    if (status === "ok" || status === "caution" || status === "no") facts[key] = { status };
  }
  return facts;
}

// ── 판정 ────────────────────────────────────────────────────────────────

export type VisitVerdictLevel = "ok" | "check" | "unknown";
export type VerdictChipStatus = AccessFactStatus | "unknown";

export type VerdictChip = {
  key: AccessFactKey;
  label: string;
  status: VerdictChipStatus;
  /** 화면 낭독용: "출입구 턱 없음, 확인됨" */
  spoken: string;
};

export type VisitVerdict = {
  level: VisitVerdictLevel;
  title: string;
  /** 행 배지용 짧은 판정 */
  shortTitle: string;
  /** 판단 기준 — 저장된 필요가 있으면 그 기준, 없으면 일반 휠체어 접근 기준 */
  basis: "needs" | "general";
  needLabels: string[];
  chips: VerdictChip[];
  /** 판정이 "가능"이 아닐 때 가장 큰 이유(근거 원문 포함) */
  reason: { label: string; text: string } | null;
};

const FACT_LABEL: Record<AccessFactKey, string> = {
  entrance: "출입구",
  route: "접근로",
  restroom: "장애인 화장실",
  elevator: "엘리베이터",
  parking: "장애인 주차",
  stroller: "유모차",
  visual: "시각 안내",
  hearing: "청각 안내",
  family: "수유실·아기의자",
  guide: "안내 인력"
};

export const VERDICT_STATUS_WORD: Record<VerdictChipStatus, string> = {
  ok: "확인됨",
  caution: "조건 있음",
  no: "어려움",
  unknown: "정보 없음"
};

type NeedRule = { label: string; required: AccessFactKey[]; extra: AccessFactKey[] };

// 저장된 필요(HOME_NEED_OPTIONS 의 id) → 판정에 쓰는 사실. 판정 근거가 없는 필요(쉬운 설명·대중교통)는
// 기준에서 빼고, 기준 문구에도 넣지 않는다(판정하지 않은 것을 판정한 것처럼 보이지 않게).
const NEED_RULES: Record<string, NeedRule> = {
  step_free: { label: "계단 없는 이동", required: ["entrance", "route"], extra: ["elevator"] },
  accessible_toilet: { label: "장애인 화장실", required: ["restroom"], extra: [] },
  parking_friendly: { label: "장애인 주차", required: ["parking"], extra: [] },
  stroller_friendly: { label: "유모차 이동", required: ["stroller", "entrance"], extra: ["route"] },
  visual_guidance: { label: "시각 지원", required: ["visual"], extra: [] },
  hearing_guidance: { label: "청각 지원", required: ["hearing"], extra: [] },
  family_support: { label: "영유아 동반", required: ["family"], extra: [] },
  guided_support: { label: "안내 지원", required: ["guide"], extra: [] }
};

const GENERAL_RULE = {
  required: ["entrance", "route"] as AccessFactKey[],
  extra: ["restroom", "elevator", "parking"] as AccessFactKey[]
};

const MAX_CHIPS = 4;
const CHIP_ORDER: Record<VerdictChipStatus, number> = { no: 0, caution: 1, ok: 2, unknown: 3 };

function chipLabel(key: AccessFactKey, fact: AccessFact | undefined) {
  if (key === "entrance" && fact?.status === "ok" && fact.text && /턱|단차/.test(fact.text)) {
    return "출입구 턱 없음";
  }
  return FACT_LABEL[key];
}

function trimReason(text: string) {
  return text.length > 80 ? `${text.slice(0, 79)}…` : text;
}

export function computeVisitVerdict(
  facts: AccessFacts,
  needIds: readonly string[] = []
): VisitVerdict {
  const rules = needIds.flatMap((id) => (NEED_RULES[id] ? [NEED_RULES[id]] : []));
  const basis = rules.length > 0 ? "needs" : "general";
  const required = [
    ...new Set(basis === "needs" ? rules.flatMap((r) => r.required) : GENERAL_RULE.required)
  ];
  const extra = [
    ...new Set(basis === "needs" ? rules.flatMap((r) => r.extra) : GENERAL_RULE.extra)
  ].filter((key) => !required.includes(key));

  const statusOf = (key: AccessFactKey): VerdictChipStatus => facts[key]?.status ?? "unknown";
  const requiredStatuses = required.map(statusOf);
  const extraStatuses = extra.map(statusOf);

  let level: VisitVerdictLevel;
  if (requiredStatuses.every((s) => s === "unknown")) level = "unknown";
  else if (requiredStatuses.some((s) => s !== "ok") || extraStatuses.includes("no"))
    level = "check";
  else level = "ok";

  const mobility =
    basis === "general" || needIds.includes("step_free")
      ? "wheelchair"
      : needIds.includes("stroller_friendly")
        ? "stroller"
        : null;
  const okTitle =
    mobility === "wheelchair"
      ? "휠체어로 방문 가능"
      : mobility === "stroller"
        ? "유모차로 방문 가능"
        : "필요한 지원 확인됨";
  const title = level === "ok" ? okTitle : level === "check" ? "조건 확인 필요" : "정보 미확인";
  const shortTitle =
    level === "ok"
      ? mobility === "wheelchair"
        ? "휠체어 가능"
        : mobility === "stroller"
          ? "유모차 가능"
          : "지원 확인"
      : level === "check"
        ? "조건 확인"
        : "정보 미확인";

  const makeChip = (key: AccessFactKey): VerdictChip => {
    const status = statusOf(key);
    const label = chipLabel(key, facts[key]);
    return { key, label, status, spoken: `${label}, ${VERDICT_STATUS_WORD[status]}` };
  };
  const requiredChips = required.map(makeChip);
  const extraChips = extra
    .map(makeChip)
    .sort((a, b) => CHIP_ORDER[a.status] - CHIP_ORDER[b.status]);
  const chips = [...requiredChips, ...extraChips].slice(
    0,
    Math.max(MAX_CHIPS, requiredChips.length)
  );

  let reason: VisitVerdict["reason"] = null;
  if (level !== "ok") {
    const ordered = [...requiredChips, ...extraChips];
    const worst = ordered
      .filter((chip) => chip.status === "no" || chip.status === "caution")
      .sort((a, b) => CHIP_ORDER[a.status] - CHIP_ORDER[b.status])[0];
    const worstText = worst ? facts[worst.key]?.text : undefined;
    if (worst && worstText) reason = { label: FACT_LABEL[worst.key], text: trimReason(worstText) };
    else if (worst)
      reason = { label: FACT_LABEL[worst.key], text: VERDICT_STATUS_WORD[worst.status] };
    else {
      const missing = requiredChips.find((chip) => chip.status === "unknown");
      if (missing) reason = { label: FACT_LABEL[missing.key], text: "자료에 정보가 없어요" };
    }
  }

  return {
    level,
    title,
    shortTitle,
    basis,
    needLabels: [...new Set(rules.map((r) => r.label))],
    chips,
    reason
  };
}

/** TourAPI modifiedtime("20260914123456") → "2026.09.14". 형식이 다르면 null. */
export function formatSourceDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  if (digits.length >= 8) {
    const y = digits.slice(0, 4);
    const m = digits.slice(4, 6);
    const d = digits.slice(6, 8);
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}.${m}.${d}`;
    }
  }
  return null;
}
