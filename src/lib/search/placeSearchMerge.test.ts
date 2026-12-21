import assert from "node:assert/strict";
import test from "node:test";
import type { SearchPlace } from "./kakaoSearch.ts";
import {
  computeSearchResultCount,
  filterPlacesByKeyword,
  mergeDatabaseAndKakaoPlaces
} from "./placeSearchMerge.ts";

const place = (id: string, lat: number, lng: number, extra: Partial<SearchPlace> = {}) =>
  ({ id, name: id, lat, lng, image: "", ...extra }) as SearchPlace;

test("카카오 결과만 있으면 헤더 개수는 카카오 결과 수가 된다", () => {
  const { places, kakaoCount } = mergeDatabaseAndKakaoPlaces(
    [],
    [place("kakao_1", 36.35, 127.38, { source: "kakao" }), place("kakao_2", 36.36, 127.39)]
  );
  assert.equal(places.length, 2);
  assert.equal(kakaoCount, 2);
  assert.equal(computeSearchResultCount({ databaseTotal: 0, kakaoCount }), 2);
});

test("DB 와 같은 좌표의 카카오 결과는 빼고, 남은 카카오 수만 더한다", () => {
  const { places, kakaoCount } = mergeDatabaseAndKakaoPlaces(
    [place("1", 36.3501, 127.3801)],
    [place("kakao_dup", 36.3502, 127.3802), place("kakao_new", 36.4, 127.4)]
  );
  assert.deepEqual(
    places.map((p) => p.id),
    ["1", "kakao_new"]
  );
  assert.equal(kakaoCount, 1);
  assert.equal(computeSearchResultCount({ databaseTotal: 120, kakaoCount }), 121);
});

test("개수 계산은 음수·NaN 을 0 으로 본다", () => {
  assert.equal(computeSearchResultCount({ databaseTotal: Number.NaN, kakaoCount: -3 }), 0);
});

test("즐겨찾기 + 검색어는 교집합 — 이름이나 주소에 검색어가 있는 것만", () => {
  const liked = [
    place("1", 0, 0, { name: "성심당 본점", address: "대전 중구 대종로" }),
    place("2", 0, 0, { name: "한밭수목원", address: "대전 서구 둔산대로" }),
    place("3", 0, 0, { name: "엑스포공원", address: "대전 유성구" })
  ];
  assert.deepEqual(
    filterPlacesByKeyword(liked, "성심 당").map((p) => p.id),
    ["1"]
  );
  assert.deepEqual(
    filterPlacesByKeyword(liked, "서구").map((p) => p.id),
    ["2"]
  );
  assert.equal(filterPlacesByKeyword(liked, "  ").length, 3);
});
