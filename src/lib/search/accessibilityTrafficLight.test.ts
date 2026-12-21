import assert from "node:assert/strict";
import test from "node:test";
import { resolveTrafficLightMarker, TRAFFIC_LIGHT_LEGEND } from "./accessibilityTrafficLight.ts";

test("신호등 무장애 지도는 방문 판단(확인됨·확인 필요·미확인)에 따라 3단계 색상을 반환한다", () => {
  assert.deepEqual(resolveTrafficLightMarker("ok"), {
    tone: "safe",
    color: "#059669",
    label: "✓"
  });
  assert.deepEqual(resolveTrafficLightMarker("check"), {
    tone: "caution",
    color: "#d97706",
    label: "!"
  });
  assert.deepEqual(resolveTrafficLightMarker("unknown"), {
    tone: "unknown",
    color: "#64748b"
  });
  assert.deepEqual(resolveTrafficLightMarker(null), { tone: "unknown", color: "#64748b" });
  assert.equal(TRAFFIC_LIGHT_LEGEND.length, 3);
});
