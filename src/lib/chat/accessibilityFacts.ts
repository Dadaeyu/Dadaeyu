const WHEELCHAIR_LABELS = ["출입통로", "접근로", "엘리베이터", "휠체어"];

/** 물어본 조건에 답이 되는 접근성 항목 이름. */
export function getRelevantAccessibilityLabels(needs: readonly string[]) {
  if (needs.includes("stroller")) return ["유모차", "출입통로", "엘리베이터", "수유실"];
  if (needs.includes("accessible_toilet")) return ["장애인 화장실"];
  if (needs.includes("accessible_parking")) return ["장애인 주차"];
  if (needs.includes("public_transport")) return ["대중교통", "접근로"];
  if (needs.includes("visual_impairment"))
    return ["점자블록", "보조견", "안내요원", "오디오 가이드"];
  if (needs.includes("hearing_impairment")) return ["수화", "자막", "청각"];
  return WHEELCHAIR_LABELS;
}

/** 물어본 조건과 관련된 항목만 우선순위대로 고른다. 주차 요금처럼 무관한 내용은 답에 넣지 않는다. */
export function selectRelevantAccessibilityFacts(
  items: readonly string[],
  needs: readonly string[]
) {
  return getRelevantAccessibilityLabels(needs).flatMap((label) =>
    items.filter((item) => item.startsWith(`${label}:`))
  );
}

/** 관련 항목을 앞으로 보내, 개수를 자를 때 물어본 내용이 빠지지 않게 한다. */
export function sortAccessibilityFactsByRelevance(
  items: readonly string[],
  needs: readonly string[]
) {
  const relevant = needs.length ? selectRelevantAccessibilityFacts(items, needs) : [];
  return [...relevant, ...items.filter((item) => !relevant.includes(item))];
}
