import assert from "node:assert/strict";
import test from "node:test";
import {
  buildKakaoNearbyUrl,
  formatDistance,
  isValidSearchCenter,
  normalizeEmergencyDocuments
} from "./emergencyNearby.ts";

test("병원·약국은 카테고리 검색, 관광안내소는 키워드 검색으로 지도 중심 기준 거리순", () => {
  const hospital = new URL(buildKakaoNearbyUrl("hospital", 36.35, 127.38));
  assert.match(hospital.pathname, /category\.json$/u);
  assert.equal(hospital.searchParams.get("category_group_code"), "HP8");
  assert.equal(hospital.searchParams.get("x"), "127.38");
  assert.equal(hospital.searchParams.get("y"), "36.35");
  assert.equal(hospital.searchParams.get("sort"), "distance");

  assert.equal(
    new URL(buildKakaoNearbyUrl("pharmacy", 36.35, 127.38)).searchParams.get("category_group_code"),
    "PM9"
  );
  const info = new URL(buildKakaoNearbyUrl("tourinfo", 36.35, 127.38));
  assert.match(info.pathname, /keyword\.json$/u);
  assert.equal(info.searchParams.get("query"), "관광안내소");
});

test("좌표 검증과 문서 정규화", () => {
  assert.equal(isValidSearchCenter(36.35, 127.38), true);
  assert.equal(isValidSearchCenter(0, 0), false);
  assert.equal(isValidSearchCenter(Number.NaN, 127), false);

  const places = normalizeEmergencyDocuments("pharmacy", [
    { id: "2", place_name: "먼 약국", x: "127.4", y: "36.4", distance: "1500" },
    { id: "1", place_name: "가까운 약국", x: "127.38", y: "36.35", distance: "120", phone: "" },
    { id: "3", place_name: "", x: "127", y: "36" },
    { id: "4", place_name: "좌표없음", x: "abc", y: "36" }
  ]);
  assert.deepEqual(
    places.map((p) => p.id),
    ["emg_pharmacy_1", "emg_pharmacy_2"]
  );
  assert.equal(places[0].phone, null);
  assert.equal(formatDistance(places[0].distanceM), "120m");
  assert.equal(formatDistance(1500), "1.5km");
  assert.equal(formatDistance(null), "거리 미확인");
});
