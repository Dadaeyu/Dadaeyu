import assert from "node:assert/strict";
import test from "node:test";
import {
  computeDistanceM,
  evaluateFacilityAvailability,
  extractRestroomBadges,
  findNearbyDaejeonChargers,
  findNearbyDaejeonToilets,
  isConfirmedRestroomText,
  mergeSafetyPlaces,
  type FacilitySchedule
} from "./daejeonSafetyFacilities.ts";

test("평일 주간과 토요일 야간에 따라 관공서 충전기와 지하철역 충전기의 이용 가능 여부가 정확히 갈린다", () => {
  const officeSchedule: FacilitySchedule = {
    weekday: { startMin: 9 * 60, endMin: 18 * 60 },
    saturday: null,
    sunday: null,
    label: "평일 09:00~18:00"
  };
  const metroSchedule: FacilitySchedule = {
    weekday: { startMin: 5 * 60 + 30, endMin: 24 * 60 },
    saturday: { startMin: 5 * 60 + 30, endMin: 24 * 60 },
    sunday: { startMin: 5 * 60 + 30, endMin: 24 * 60 },
    label: "매일 05:30~24:00"
  };

  // 2026-12-23(수) 14:00 KST = 05:00 UTC
  const weekdayAfternoon = new Date("2026-12-23T05:00:00Z");
  // 2026-12-26(토) 21:00 KST = 12:00 UTC
  const saturdayNight = new Date("2026-12-26T12:00:00Z");

  assert.equal(evaluateFacilityAvailability(officeSchedule, weekdayAfternoon), "open");
  assert.equal(evaluateFacilityAvailability(officeSchedule, saturdayNight), "closed");
  assert.equal(evaluateFacilityAvailability(metroSchedule, saturdayNight), "open");
});

test("대전시청 기준 주변 충전기와 개방 화장실을 거리순으로 찾고 토요일 밤에 관공서는 종료로 표시한다", () => {
  const saturdayNight = new Date("2026-12-26T12:00:00Z");
  const chargers = findNearbyDaejeonChargers(36.3504, 127.3845, 3000, saturdayNight);
  assert.ok(chargers.length >= 2);
  assert.ok((chargers[0].distanceM ?? Infinity) <= (chargers[1].distanceM ?? Infinity));

  const metro = chargers.find((c) => c.id.includes("chg_metro_cityhall"));
  const office = chargers.find((c) => c.id.includes("chg_office_seogu"));
  assert.equal(metro?.availability, "open");
  assert.equal(office?.availability, "closed");

  const toilets = findNearbyDaejeonToilets(36.3504, 127.3845, 3000, saturdayNight);
  const boramae = toilets.find((t) => t.id.includes("toi_boramae_park"));
  const cityhall = toilets.find((t) => t.id.includes("toi_cityhall_1f"));
  assert.equal(boramae?.availability, "open");
  assert.equal(cityhall?.availability, "closed");
});

test("무장애 화장실 텍스트 판별·배지 추출과 중복 병합이 동작한다", () => {
  assert.equal(isConfirmedRestroomText("없음"), false);
  assert.equal(isConfirmedRestroomText("   "), false);
  assert.equal(isConfirmedRestroomText("장애인 화장실 있음(남녀구분, 자동문)"), true);

  assert.deepEqual(extractRestroomBadges("장애인 화장실 있음(남녀구분, 자동문, 비상벨)"), [
    "장애인 화장실",
    "남녀분리",
    "자동문"
  ]);

  assert.equal(computeDistanceM(36.35, 127.38, 36.35, 127.38), 0);

  const merged = mergeSafetyPlaces(
    [
      {
        id: "a",
        kind: "charger",
        name: "시청역 충전기",
        lat: 36.3511,
        lng: 127.3867,
        phone: null,
        address: null,
        distanceM: 100,
        placeUrl: null
      }
    ],
    [
      {
        id: "b",
        kind: "charger",
        name: "시청역 충전기(중복)",
        lat: 36.35115,
        lng: 127.38675,
        phone: null,
        address: null,
        distanceM: 105,
        placeUrl: null
      },
      {
        id: "c",
        kind: "charger",
        name: "멀리 있는 충전기",
        lat: 36.36,
        lng: 127.39,
        phone: null,
        address: null,
        distanceM: 900,
        placeUrl: null
      }
    ]
  );
  assert.deepEqual(
    merged.map((m) => m.id),
    ["a", "c"]
  );
});

test("공휴일에는 평일 전용 관공서 충전기를 종료로, 지하철역 충전기는 이용 가능으로 표시한다", () => {
  // 2026-12-25(금, 성탄절) 11:00 KST
  const christmas = new Date("2026-12-25T02:00:00Z");
  const chargers = findNearbyDaejeonChargers(36.3504, 127.3845, 3000, christmas, true);
  const byId = (id: string) => chargers.find((c) => c.id.includes(id))?.availability;
  assert.equal(byId("chg_office_seogu"), "closed");
  assert.equal(byId("chg_metro_cityhall"), "open");
});

test("월요일 휴관과 휴관 확인이 필요한 곳을 이용 가능으로 안내하지 않는다", () => {
  // 2026-12-28(월) 11:00 KST
  const monday = new Date("2026-12-28T02:00:00Z");
  const chargers = findNearbyDaejeonChargers(36.3771, 127.375, 50000, monday);
  const byId = (id: string) => chargers.find((c) => c.id.includes(id))?.availability;
  assert.equal(byId("chg_expo_science"), "closed");
  assert.equal(byId("chg_daecheong"), "unknown");
});
