import assert from "node:assert/strict";
import test from "node:test";
import {
  buildStoredReportContent,
  classifyReportFreshness,
  formatReportAge,
  formatReportTimestamp,
  inferReportTypeFromContent,
  stripStoredReportContent,
  toPublicPlaceReports,
  validatePlaceReportInput
} from "./placeStatusReports.ts";

const NOW = Date.parse("2026-11-03T12:00:00+09:00");
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();

test("유형별 유효 시간이 지나면 오래된 제보, 30일이 지나면 숨김", () => {
  assert.equal(classifyReportFreshness("temporary_closure", hoursAgo(2), NOW), "fresh");
  assert.equal(classifyReportFreshness("temporary_closure", hoursAgo(30), NOW), "stale");
  assert.equal(classifyReportFreshness("construction", hoursAgo(30), NOW), "fresh");
  assert.equal(classifyReportFreshness("construction", hoursAgo(24 * 31), NOW), "expired");
  assert.equal(classifyReportFreshness("construction", "invalid", NOW), "expired");
});

test("제보 시각 표기", () => {
  assert.equal(formatReportAge(hoursAgo(0), NOW), "방금 전");
  assert.equal(formatReportAge(hoursAgo(3), NOW), "3시간 전");
  assert.equal(formatReportAge(hoursAgo(50), NOW), "2일 전");
  assert.equal(formatReportTimestamp("2026-11-03T05:05:00Z"), "11월 3일 14:05");
});

test("입력 검증 — 유형 필수, 정보 오류는 설명 필수, 길이 제한", () => {
  assert.equal(validatePlaceReportInput(null).ok, false);
  assert.equal(validatePlaceReportInput({ contentId: "abc", type: "construction" }).ok, false);
  assert.equal(validatePlaceReportInput({ contentId: "123", type: "unknown" }).ok, false);
  assert.equal(
    validatePlaceReportInput({ contentId: "123", type: "info_error", content: "틀림" }).ok,
    false
  );
  assert.equal(
    validatePlaceReportInput({ contentId: "123", type: "construction", content: "x".repeat(301) })
      .ok,
    false
  );
  const ok = validatePlaceReportInput({
    contentId: " 123 ",
    type: "facility_unavailable",
    placeName: "한밭수목원",
    content: "  엘리베이터   점검 중 "
  });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.value.content, "엘리베이터 점검 중");
});

test("저장 문장은 유형·장소 표식을 붙이고, 공개할 때는 걷어낸다", () => {
  const stored = buildStoredReportContent({
    contentId: "123",
    placeName: "한밭수목원",
    type: "facility_unavailable",
    content: "엘리베이터 점검 중"
  });
  assert.equal(stored, "[시설 이용 불가] 엘리베이터 점검 중 (장소 ID 123)");
  assert.equal(inferReportTypeFromContent(stored), "facility_unavailable");
  assert.equal(stripStoredReportContent(stored), "엘리베이터 점검 중");
});

test("공개 목록은 반려·정보오류·만료를 빼고 최신순, 오래된 것은 stale 표시", () => {
  const list = toPublicPlaceReports(
    [
      {
        id: 1,
        report_type: "construction",
        content: "[공사 중] 입구 공사",
        status: "pending",
        created_at: hoursAgo(5)
      },
      {
        id: 2,
        report_type: "temporary_closure",
        content: "[임시 휴무] 휴관",
        status: "approved",
        created_at: hoursAgo(1)
      },
      {
        id: 3,
        report_type: "temporary_closure",
        content: "[임시 휴무] 지난주",
        status: "pending",
        created_at: hoursAgo(48)
      },
      {
        id: 4,
        report_type: "info_error",
        content: "[정보 오류] 전화번호",
        status: "pending",
        created_at: hoursAgo(1)
      },
      {
        id: 5,
        report_type: "construction",
        content: "[공사 중] 반려됨",
        status: "rejected",
        created_at: hoursAgo(1)
      },
      {
        id: 6,
        report_type: null,
        content: "[시설 이용 불가] 마이그레이션 전 (장소 ID 9)",
        status: "pending",
        created_at: hoursAgo(2)
      },
      {
        id: 7,
        report_type: "construction",
        content: "[공사 중] 오래됨",
        status: "approved",
        created_at: hoursAgo(24 * 40)
      }
    ],
    NOW
  );
  assert.deepEqual(
    list.map((r) => [r.id, r.freshness, r.reviewStatus]),
    [
      [2, "fresh", "approved"],
      [6, "fresh", "pending"],
      [1, "fresh", "pending"],
      [3, "stale", "pending"]
    ]
  );
  assert.equal(list[1].content, "마이그레이션 전");
});
