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
  { tone: "caution", color: "#d97706", label: "참고·주의" },
  { tone: "unknown", color: "#64748b", label: "미확인" }
];

export function resolveTrafficLightMarker(place: {
  matchedAccessibility?: boolean;
  matchedTheme?: boolean;
}): TrafficLightMarkerStyle {
  if (place.matchedAccessibility) {
    return { tone: "safe", color: "#059669", label: "✓" };
  }
  if (place.matchedTheme) {
    return { tone: "caution", color: "#d97706", label: "!" };
  }
  return { tone: "unknown", color: "#64748b" };
}
