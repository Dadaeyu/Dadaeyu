import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCourseOgPayload,
  buildDefaultOgPayload,
  buildPlaceOgPayload,
  collectUniqueOgChars,
  extractDaejeonDistrict,
  extractPlaceOgBadges,
  normalizeOgImageUrl
} from "./ogCardData.ts";

test("대전 주소에서 자치구를 정확히 추출하고 없으면 대전광역시를 반환한다", () => {
  assert.equal(extractDaejeonDistrict("대전광역시 서구 둔산대로 169"), "대전 서구");
  assert.equal(extractDaejeonDistrict("대전 유성구 대덕대로 481"), "대전 유성구");
  assert.equal(extractDaejeonDistrict("대전 중구 대종로480번길 15"), "대전 중구");
  assert.equal(extractDaejeonDistrict(null), "대전광역시");
});

test("장소 무장애 배지는 우선순위대로 최대 4개만 추출하고 없음/불가 항목은 제외한다", () => {
  const badges = extractPlaceOgBadges({
    exit: "주출입구 단차 없음",
    elevator: "엘리베이터 있음",
    restroom: "장애인 화장실 있음",
    parking: "장애인 전용 주차구역 있음",
    stroller: "없음",
    lactationroom: "불가",
    braileblock: "점자블록 있음"
  });

  assert.deepEqual(badges, ["주출입구", "엘리베이터", "장애인 화장실", "장애인 주차"]);
});

test("장소 OG 카드는 지역·카테고리·무장애 배지를 포함한 요약 페이로드를 만든다", () => {
  const payload = buildPlaceOgPayload({
    title: "한밭수목원",
    categoryLabel: "관광지",
    address: "대전광역시 서구 둔산대로 169",
    barrierfree: {
      route: "단차 없는 접근로 있음",
      restroom: "장애인 화장실 있음"
    }
  });

  assert.equal(payload.regionTag, "대전 서구 · 관광지");
  assert.equal(payload.title, "한밭수목원");
  assert.deepEqual(payload.badges, ["접근로", "장애인 화장실"]);
});

test("공개 코스 OG 카드는 동선 화살표와 일차·무장애 배지를 깔끔하게 구성한다", () => {
  const payload = buildCourseOgPayload({
    courseName: "성심당 포함 대전 휠체어 1박 2일",
    stopTitles: ["국립중앙과학관", "한밭수목원", "대전시립미술관", "성심당 DCC점"],
    flags: { hasGait: true, hasInfant: true },
    dayCount: 2
  });

  assert.equal(payload.regionTag, "대전 2일 코스 · 4곳");
  assert.equal(payload.subtitle, "국립중앙과학관 → 한밭수목원 → 대전시립미술관 외 1곳");
  assert.deepEqual(payload.badges, ["계단 없는 이동", "유모차 · 영유아"]);
});

test("한국어 서브셋 폰트 요청용 고유 문자 추출이 중복 없이 동작한다", () => {
  const chars = collectUniqueOgChars(buildDefaultOgPayload("dadaeyu.kr"));
  assert.ok(chars.includes("다"));
  assert.ok(chars.includes("✓"));
  assert.equal(chars.length, new Set(Array.from(chars)).size);
});

test("OG 대표 사진 URL은 http를 https로 정규화하고 비정상 스킴을 차단한다", () => {
  assert.equal(
    normalizeOgImageUrl("http://tong.visitkorea.or.kr/cms/resource/45/4099845_image2_1.jpg"),
    "https://tong.visitkorea.or.kr/cms/resource/45/4099845_image2_1.jpg"
  );
  assert.equal(normalizeOgImageUrl("javascript:alert(1)"), null);
  assert.equal(normalizeOgImageUrl("  "), null);
});
