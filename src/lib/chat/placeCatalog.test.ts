import assert from "node:assert/strict";
import test from "node:test";
import {
  findExactCatalogPlace,
  getVisitDayStatus,
  searchCatalog,
  type CatalogPlace
} from "./placeCatalog.ts";

function place(title: string, extra: Partial<CatalogPlace> = {}): CatalogPlace {
  return {
    contentId: title,
    title,
    category: "관광지",
    district: "서구",
    address: null,
    lat: 36.35,
    lng: 127.38,
    image: null,
    overview: "",
    tel: null,
    hours: null,
    rest: null,
    closedWeekdays: [],
    closedHoliday: false,
    fee: null,
    parking: null,
    menu: null,
    eventStart: null,
    eventEnd: null,
    accessibility: {},
    updatedAt: null,
    ...extra
  };
}

const titles = (places: CatalogPlace[], search: Parameters<typeof searchCatalog>[1]) =>
  searchCatalog(places, search).map((hit) => hit.place.title);

test("기준 위치가 있으면 반경 안을 가까운 순서로, 없으면 가장 가까운 곳을 돌려준다", () => {
  const near = place("가까운 식당", { category: "음식점", lat: 36.351 });
  const mid = place("조금 먼 식당", { category: "음식점", lat: 36.36 });
  const far = place("먼 식당", { category: "음식점", lat: 36.45 });
  const origin = { lat: 36.35, lng: 127.38 };
  const base = { today: "20261225", categories: ["음식점"], near: origin };
  assert.deepEqual(titles([far, mid, near], base), ["가까운 식당", "조금 먼 식당"]);
  assert.deepEqual(titles([far], base), ["먼 식당"]);
});

test("필요한 조건이 확인된 곳을 먼저 보여주고 제한 안내가 있는 곳은 뺀다", () => {
  const confirmed = place("확인된 곳", { accessibility: { restroom: "장애인 화장실 있음" } });
  const unknown = place("모르는 곳");
  const restricted = place("안 되는 곳", { accessibility: { restroom: "장애인 화장실 없음" } });
  assert.deepEqual(
    titles([restricted, unknown, confirmed], { today: "20261225", needs: ["accessible_toilet"] }),
    ["확인된 곳", "모르는 곳"]
  );
});

test("끝난 행사와 기간을 모르는 행사는 추천하지 않는다", () => {
  const event = { category: "축제·행사" };
  assert.deepEqual(
    titles(
      [
        place("끝난 축제", { ...event, eventStart: "20261001", eventEnd: "20261003" }),
        place("기간 없는 축제", event),
        place("새해 축제", { ...event, eventStart: "20270101", eventEnd: "20270101" })
      ],
      { today: "20261225" }
    ),
    ["새해 축제"]
  );
});

test("검색어는 이름, 메뉴, 소개에서 찾고 이미 보여준 곳은 뺀다", () => {
  const places = [
    place("소개에만", { overview: "빵이 맛있다" }),
    place("성심당 빵집"),
    place("메뉴에만", { menu: "소금빵" }),
    place("산책로")
  ];
  assert.deepEqual(titles(places, { today: "20261225", keywords: ["빵"] }), [
    "성심당 빵집",
    "메뉴에만",
    "소개에만"
  ]);
  assert.deepEqual(
    titles(places, { today: "20261225", keywords: ["빵"], excludeTitles: ["성심당 빵집"] }),
    ["메뉴에만", "소개에만"]
  );
});

test("역 이름이 비슷한 장소로 잡히지 않는다", () => {
  assert.equal(findExactCatalogPlace([place("대전역사박물관")], "대전역"), null);
});

test("방문일에 쉬는지는 요일과 공휴일 자료로 판단한다", () => {
  assert.equal(
    getVisitDayStatus(place("월 휴관", { closedWeekdays: [1] }), 1, false),
    "closed_day"
  );
  assert.equal(
    getVisitDayStatus(place("공휴일 휴무", { closedHoliday: true }), 5, true),
    "closed_holiday"
  );
  assert.equal(getVisitDayStatus(place("자료 없음"), 5, false), "unknown");
});
