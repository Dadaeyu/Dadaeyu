import assert from "node:assert/strict";
import test from "node:test";
import { getPlaceNameCandidates, rankPlacesByName } from "./namedPlace.ts";

test("이름을 물은 장소가 맨 앞에 오고, 이름이 다른 장소는 빠진다", () => {
  const ranked = rankPlacesByName(
    [
      { title: "대전엑스포시민광장" },
      { title: "한밭수목원 열대식물원" },
      { title: "한밭수목원" },
      { title: null }
    ],
    "한밭 수목원"
  );
  assert.deepEqual(
    ranked.map((place) => place.title),
    ["한밭수목원", "한밭수목원 열대식물원"]
  );
});

test("지역명을 붙여 물어도 찾고, 일부만 말한 이름도 찾는다", () => {
  assert.equal(rankPlacesByName([{ title: "한밭수목원" }], "대전 한밭수목원").length, 1);
  assert.equal(rankPlacesByName([{ title: "국립중앙과학관" }], "중앙과학관").length, 1);
});

test("지역명만 있는 이름은 짧은 표기로 넓히지 않는다", () => {
  assert.deepEqual(getPlaceNameCandidates("대전"), ["대전"]);
  assert.deepEqual(getPlaceNameCandidates("대전역"), ["대전역"]);
});
