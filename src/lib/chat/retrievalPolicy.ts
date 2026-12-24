import { filterRowsByAccessibilityEvidence } from "./accessibilityEvidence.ts";
import { selectDiverseItems } from "./recommendationDiversity.ts";

export type RetrievalPolicyAnalysis = {
  intent: "recommend_place" | "check_accessibility" | "ask_info";
  accessibility_needs: string[];
  place_name: string | null;
};

type EvidenceRankedRow = {
  title?: string | null;
  metadata?: {
    title?: unknown;
    accessibility?: Record<string, unknown>;
  } | null;
};

/**
 * 추천 질문은 반드시 요청한 접근성 근거가 확인된 장소만 통과시킨다.
 * 반면 특정 장소의 가능 여부를 묻는 질문(place_name 명시)은 장소를 통째로 탈락시키지 않고
 * 확인·제한·미확인 근거 카드로 투명하게 안내한다.
 */
export function shouldFilterRowsByAccessibilityEvidence(analysis: RetrievalPolicyAnalysis) {
  const effectiveNeeds = analysis.accessibility_needs.filter((need) => need !== "easy_explanation");
  if (!effectiveNeeds.length) return false;
  if (analysis.intent === "recommend_place") return true;
  if (analysis.intent === "check_accessibility") {
    return !analysis.place_name;
  }
  return false;
}

/**
 * 분류 모델이 놓치기 쉬운 한국어 접근성 키워드를 결정론적으로 보강 추출한다.
 */
export function detectDeterministicAccessibilityNeeds(message: string): string[] {
  const normalized = message.normalize("NFKC").toLocaleLowerCase("ko-KR");
  const needs: string[] = [];

  if (/휠체어/u.test(normalized)) needs.push("wheelchair");
  if (/유모차|수유실|아기|영유아/u.test(normalized)) needs.push("stroller");
  if (/어르신|고령|부모님|노인|효도/u.test(normalized)) needs.push("elderly");
  if (/시각\s*장애|점자|안내견|보조견|저시력/u.test(normalized)) needs.push("visual_impairment");
  if (/청각\s*장애|수어|수화|자막/u.test(normalized)) needs.push("hearing_impairment");
  if (/계단\s*없|단차\s*없|턱\s*없|무단차|경사로/u.test(normalized)) needs.push("step_free");
  if (/장애인\s*화장실|무장애\s*화장실/u.test(normalized)) needs.push("accessible_toilet");
  if (/장애인\s*주차|전용\s*주차/u.test(normalized)) needs.push("accessible_parking");
  if (/대중교통|저상버스|지하철|버스\s*타고/u.test(normalized)) needs.push("public_transport");
  if (/짧은\s*동선|가까운|이동거리\s*짧/u.test(normalized)) needs.push("short_distance");
  if (/쉬운\s*설명|쉽게\s*설명|간단히/u.test(normalized)) needs.push("easy_explanation");

  return Array.from(new Set(needs));
}

/**
 * 실내/우천/기상 민감 질문 여부를 결정론적으로 판별한다.
 */
export function isIndoorOrWeatherQuery(message: string) {
  const normalized = message.normalize("NFKC").toLocaleLowerCase("ko-KR");
  return /(실내|우천|비\s*오|비오|비\s*올|눈\s*오|폭염|더위|추위|한파|미세먼지|날씨|오늘\s*갈)/u.test(
    normalized
  );
}

/**
 * 질문에 명시된 접근성 조건이 있으면 그 조건을 우선 적용해
 * 프로필에 저장된 다른 조건과의 과도한 AND 충돌(0건 반환)을 방지한다.
 * 질문에 명시 조건이 없을 때만 프로필 저장 조건을 이어받는다.
 */
export function resolveEffectiveAccessibilityNeeds({
  classifiedNeeds,
  profileNeeds,
  message
}: {
  classifiedNeeds: readonly string[];
  profileNeeds: readonly string[];
  message: string;
}): string[] {
  const deterministicNeeds = detectDeterministicAccessibilityNeeds(message);
  const explicitNeeds = Array.from(new Set([...classifiedNeeds, ...deterministicNeeds]));

  if (explicitNeeds.length > 0) {
    return explicitNeeds;
  }

  return Array.from(new Set(profileNeeds));
}

/**
 * 요청한 접근성 조건으로 후보군을 필터링한다.
 * 유모차(stroller) 요청에서 '유모차 대여' 문구가 있는 장소가 0건이면,
 * 개인 유모차를 끌고 이동할 수 있는 단차 없음·엘리베이터(step_free) 확인 장소로 안전하게 폴백한다.
 */
export function filterRowsWithStrollerStepFreeFallback<T extends EvidenceRankedRow>(
  rows: readonly T[],
  needs: readonly string[]
): T[] {
  const strictMatches = filterRowsByAccessibilityEvidence(rows, needs);
  if (strictMatches.length > 0 || !needs.includes("stroller")) {
    return strictMatches;
  }

  const relaxedNeeds = Array.from(
    new Set(needs.map((need) => (need === "stroller" ? "step_free" : need)))
  );
  return filterRowsByAccessibilityEvidence(rows, relaxedNeeds);
}

/**
 * 상위 N개 절단(limit) 전에 전체 후보군에서 접근성 근거 필터를 먼저 적용한다.
 * 이렇게 해야 벡터/키워드 후보 6~40번째에 있는 근거 확인 장소가 잘려나가지 않고 상위로 승격된다.
 */
export function selectEvidenceAwareRankedRows<T extends EvidenceRankedRow>({
  rankedRows,
  analysis,
  seenPlaceTitles,
  limit
}: {
  rankedRows: readonly T[];
  analysis: RetrievalPolicyAnalysis;
  seenPlaceTitles: readonly string[];
  limit: number;
}): T[] {
  const eligibleRows = shouldFilterRowsByAccessibilityEvidence(analysis)
    ? filterRowsWithStrollerStepFreeFallback(rankedRows, analysis.accessibility_needs)
    : [...rankedRows];

  return selectDiverseItems({
    items: eligibleRows,
    getTitle: (row) => {
      if (typeof row.title === "string" && row.title.trim()) return row.title;
      if (typeof row.metadata?.title === "string" && row.metadata.title.trim()) {
        return row.metadata.title;
      }
      return "";
    },
    limit,
    seenTitles: [...seenPlaceTitles]
  });
}
