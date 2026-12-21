import assert from "node:assert/strict";
import test from "node:test";
import { resolveTrafficLightMarker, TRAFFIC_LIGHT_LEGEND } from "./accessibilityTrafficLight.ts";

test("신호등 무장애 지도는 접근성 일치·참고·미확인에 따라 3단계 색상을 반환한다", () => {
  assert.deepEqual(resolveTrafficLightMarker({ matchedAccessibility: true }), {
    tone: "safe",
    color: "#059669",
    label: "✓"
  });
  assert.deepEqual(resolveTrafficLightMarker({ matchedAccessibility: false, matchedTheme: true }), {
    tone: "caution",
    color: "#d97706",
    label: "!"
  });
  assert.deepEqual(resolveTrafficLightMarker({}), {
    tone: "unknown",
    color: "#64748b"
  });
  assert.equal(TRAFFIC_LIGHT_LEGEND.length, 3);
});
