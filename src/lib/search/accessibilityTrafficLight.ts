export type TrafficLightTone = "safe" | "caution" | "unknown";

export interface TrafficLightMarkerStyle {
  tone: TrafficLightTone;
  color: string;
  label?: string;
}

export const TRAFFIC_LIGHT_LEGEND: ReadonlyArray<{
  tone: TrafficLightTone;
  color: string;
  label: string;
}> = [
  { tone: "safe", color: "#059669", label: "조건 일치" },
  { tone: "caution", color: "#d97706", label: "확인 필요" },
  { tone: "unknown", color: "#64748b", label: "미확인" }
];

/**
 * 방문 판단 단계(목록·상세의 판단 배지와 같은 규칙)를 핀 색으로 바꾼다.
 * ok: 내 조건 확인됨, check: 일부 주의·불가, unknown/null: 자료 없음(카카오 장소 포함).
 */
export function resolveTrafficLightMarker(
  level: "ok" | "check" | "unknown" | null | undefined
): TrafficLightMarkerStyle {
  if (level === "ok") {
    return { tone: "safe", color: "#059669", label: "✓" };
  }
  if (level === "check") {
    return { tone: "caution", color: "#d97706", label: "!" };
  }
  return { tone: "unknown", color: "#64748b" };
}
