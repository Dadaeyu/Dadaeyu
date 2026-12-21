import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAccessFactsFromGroups,
  buildAccessFactsFromRow,
  classifyAccessibilityText,
  compactAccessFacts,
  computeVisitVerdict,
  expandCompactAccess,
  formatSourceDate
} from "./accessVerdict.ts";

const HANBAT_GROUPS = [
  {
    category: "보행",
    items: [
      { label: "주차", text: "장애인 주차장 있음_무장애 편의시설" },
      { label: "대중교통", text: "출입구까지 평지로 되어 있으나 흙(돌) 구간 있음" },
      { label: "휠체어", text: "대여가능" },
      { label: "출구정보", text: "주출입구는 턱이 없어 휠체어 접근 가능함" },
      { label: "엘리베이터", text: "엘리베이터 있음(연구관리동)" },
      { label: "화장실", text: "장애인 화장실 있음(연구관리동)" }
    ]
  },
  { category: "영유아", items: [{ label: "수유실", text: "수유실 있음(방문자 안내센터)" }] }
];

test("문구 분류는 턱 없음은 가능, 턱 있음은 주의로 본다", () => {
  assert.equal(classifyAccessibilityText("주출입구는 턱이 없어 휠체어 접근 가능함"), "ok");
  assert.equal(classifyAccessibilityText("출입구에 턱이 있음"), "caution");
  assert.equal(classifyAccessibilityText("엘리베이터 없음"), "no");
  assert.equal(classifyAccessibilityText("안내판"), "info");
});

test("저장된 필요가 없으면 일반 휠체어 접근 기준으로 판단하고 근거 원문을 남긴다", () => {
  const verdict = computeVisitVerdict(buildAccessFactsFromGroups(HANBAT_GROUPS));
  assert.equal(verdict.basis, "general");
  assert.equal(verdict.level, "check");
  assert.equal(verdict.title, "조건 확인 필요");
  assert.deepEqual(
    verdict.chips.map((chip) => [chip.label, chip.status]),
    [
      ["출입구 턱 없음", "ok"],
      ["접근로", "caution"],
      ["장애인 화장실", "ok"],
      ["엘리베이터", "ok"]
    ]
  );
  assert.deepEqual(verdict.reason, {
    label: "접근로",
    text: "출입구까지 평지로 되어 있으나 흙(돌) 구간 있음"
  });
});

test("접근로·출입구가 모두 확인되면 휠체어로 방문 가능", () => {
  const facts = buildAccessFactsFromRow({
    exit: "주출입구 턱 없음",
    publictransport: "출입구까지 경사로 없이 평탄한 보도",
    restroom: "장애인 화장실 있음",
    contentid: "1"
  });
  // "경사로 없이"는 경사 신호라 보수적으로 주의 — 평탄 문구만으로 올리지 않는다.
  assert.equal(computeVisitVerdict(facts).level, "check");
  const ok = buildAccessFactsFromRow({
    exit: "주출입구 턱 없음",
    route: "출입구까지 평지 보도로 접근 가능",
    restroom: "장애인 화장실 있음"
  });
  const verdict = computeVisitVerdict(ok);
  assert.equal(verdict.level, "ok");
  assert.equal(verdict.title, "휠체어로 방문 가능");
  assert.equal(verdict.reason, null);
});

test("노선 안내 문구는 접근로 근거로 쓰지 않는다", () => {
  const facts = buildAccessFactsFromRow({ route: "102번 버스 시청 하차", exit: "출입구 턱 없음" });
  assert.equal(facts.route, undefined);
  const verdict = computeVisitVerdict(facts);
  assert.equal(verdict.level, "check");
  assert.equal(verdict.chips[1].status, "unknown");
});

test("자료가 없으면 정보 미확인", () => {
  const verdict = computeVisitVerdict({});
  assert.equal(verdict.level, "unknown");
  assert.equal(verdict.title, "정보 미확인");
  assert.equal(verdict.shortTitle, "정보 미확인");
});

test("저장된 필요 기준 — 판정 근거가 없는 필요는 기준에서 뺀다", () => {
  const facts = buildAccessFactsFromGroups(HANBAT_GROUPS);
  const verdict = computeVisitVerdict(facts, ["family_support", "easy_explanation"]);
  assert.equal(verdict.basis, "needs");
  assert.deepEqual(verdict.needLabels, ["영유아 동반"]);
  assert.equal(verdict.level, "ok");
  assert.equal(verdict.title, "필요한 지원 확인됨");
  const onlyEasy = computeVisitVerdict(facts, ["easy_explanation"]);
  assert.equal(onlyEasy.basis, "general");
});

test("검색 행 요약은 상태 값만 담고 다시 펼쳐도 같은 판정", () => {
  const facts = buildAccessFactsFromGroups(HANBAT_GROUPS);
  const compact = compactAccessFacts(facts);
  assert.equal(compact.route, "caution");
  assert.ok(Object.values(compact).every((value) => typeof value === "string" && value.length < 8));
  assert.equal(computeVisitVerdict(expandCompactAccess(compact)).level, "check");
  assert.equal(computeVisitVerdict(expandCompactAccess({})).level, "unknown");
});

test("자료 기준일 형식", () => {
  assert.equal(formatSourceDate("20260914123456"), "2026.09.14");
  assert.equal(formatSourceDate(null), null);
  assert.equal(formatSourceDate("abc"), null);
});
