import assert from "node:assert/strict";
import test from "node:test";
import {
  selectRelevantAccessibilityFacts,
  sortAccessibilityFactsByRelevance
} from "./accessibilityFacts.ts";

const items = [
  "주차: 대형 2,000원",
  "편의시설: 기념품점",
  "장애인 화장실: 장애인 화장실 있음",
  "접근로: 출입구까지 평지",
  "출입통로: 턱이 없음"
];

test("휠체어 질문에는 주차 요금·매점 정보를 근거로 쓰지 않는다", () => {
  assert.deepEqual(selectRelevantAccessibilityFacts(items, ["wheelchair"]), [
    "출입통로: 턱이 없음",
    "접근로: 출입구까지 평지"
  ]);
  assert.deepEqual(selectRelevantAccessibilityFacts(items.slice(0, 2), ["wheelchair"]), []);
});

test("장애인 화장실을 함께 물으면 화장실 항목이 맨 앞에 온다", () => {
  assert.equal(
    sortAccessibilityFactsByRelevance(items, ["wheelchair", "accessible_toilet"])[0],
    "장애인 화장실: 장애인 화장실 있음"
  );
  assert.deepEqual(sortAccessibilityFactsByRelevance(items, []), items);
});
