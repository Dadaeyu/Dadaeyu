import assert from "node:assert/strict";
import test from "node:test";
import {
  formatRelativeCheckinTime,
  isValidFieldCheckinTag,
  mergeCheckins,
  normalizeCheckinNote,
  summarizeFieldCheckins,
  type PlaceFieldCheckinItem
} from "./placeCheckin.ts";

test("현장 인증 태그 유효성과 한 줄 메모 길이를 검증한다", () => {
  assert.equal(isValidFieldCheckinTag("step_free_ok"), true);
  assert.equal(isValidFieldCheckinTag("elevator_issue"), true);
  assert.equal(isValidFieldCheckinTag("invalid"), false);
  assert.equal(normalizeCheckinNote("   "), null);
  assert.equal(normalizeCheckinNote("  후문 경사로가   완만해요 "), "후문 경사로가 완만해요");
  assert.equal(normalizeCheckinNote("가".repeat(120))?.length, 80);
});

test("현장 인증 집계와 상대 시간 포맷을 정확히 계산한다", () => {
  const now = Date.parse("2026-12-21T15:00:00+09:00");
  const items: PlaceFieldCheckinItem[] = [
    {
      id: "1",
      placeKey: "p1",
      placeTitle: "한밭수목원",
      tag: "step_free_ok",
      note: "정문 평탄해요",
      createdAt: "2026-12-21T14:59:30+09:00"
    },
    {
      id: "2",
      placeKey: "p1",
      placeTitle: "한밭수목원",
      tag: "toilet_ok",
      note: null,
      createdAt: "2026-12-21T12:00:00+09:00"
    },
    {
      id: "3",
      placeKey: "p1",
      placeTitle: "한밭수목원",
      tag: "slope_caution",
      note: "동원 입구 경사 있음",
      createdAt: "2026-12-18T12:00:00+09:00"
    }
  ];

  const summary = summarizeFieldCheckins(items);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.confirmedCount, 2);
  assert.equal(summary.cautionCount, 1);
  assert.equal(summary.countsByTag.step_free_ok, 1);
  assert.equal(summary.countsByTag.slope_caution, 1);
  assert.equal(formatRelativeCheckinTime(items[0].createdAt, now), "방금 전");
  assert.equal(formatRelativeCheckinTime(items[1].createdAt, now), "3시간 전");
  assert.equal(formatRelativeCheckinTime(items[2].createdAt, now), "3일 전");

  const merged = mergeCheckins([items[2]], [items[0], items[2], items[1]]);
  assert.deepEqual(
    merged.map((item) => item.id),
    ["1", "2", "3"]
  );
});
