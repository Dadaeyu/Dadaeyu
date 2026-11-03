import assert from "node:assert/strict";
import test from "node:test";
import { getHomeOpenStatus, getHomePlaceVerdict, isHomePlaceClosedToday } from "./homeVerdict.ts";
import type { RankedHomePlace } from "./homeData.ts";

// 2026-11-02 은 월요일.
const monday10am = new Date(2026, 10, 2, 10, 0);
const monday8pm = new Date(2026, 10, 2, 20, 0);
const tuesday10am = new Date(2026, 10, 3, 10, 0);

function place(overrides: Partial<RankedHomePlace> = {}): RankedHomePlace {
  return {
    id: "p1",
    title: "테스트 장소",
    category: "관광지",
    address: null,
    imageUrl: null,
    latitude: null,
    longitude: null,
    sourceUpdatedAt: null,
    overview: null,
    hours: null,
    restDate: null,
    fee: null,
    phone: null,
    parking: null,
    officialUrl: null,
    reservationUrl: null,
    accessibility: [],
    matchedNeedIds: [],
    ...overrides
  };
}

test("정기 휴무 요일만 오늘 휴무로 판단하고 주기 휴무·명절은 판단을 보류한다", () => {
  assert.equal(isHomePlaceClosedToday("매주 월요일", monday10am), true);
  assert.equal(isHomePlaceClosedToday("매주 월요일", tuesday10am), false);
  assert.equal(isHomePlaceClosedToday("매월 첫째 월요일", monday10am), null);
  assert.equal(isHomePlaceClosedToday("1월 1일, 설·추석 당일", monday10am), null);
  assert.equal(isHomePlaceClosedToday("연중무휴", monday10am), false);
  assert.equal(isHomePlaceClosedToday(null, monday10am), null);
});

test("운영시간이 하나로 적혀 있을 때만 지금 운영 여부를 알려준다", () => {
  const hours = "09:00~18:00 (입장마감 17:00)";
  assert.deepEqual(getHomeOpenStatus({ hours, restDate: null }, tuesday10am), {
    state: "open",
    label: "운영 중 · 18:00까지"
  });
  assert.equal(getHomeOpenStatus({ hours, restDate: null }, monday8pm)?.state, "closed_for_day");
  assert.equal(
    getHomeOpenStatus({ hours, restDate: "매주 월요일" }, monday10am)?.state,
    "closed_today"
  );
  assert.equal(
    getHomeOpenStatus(
      { hours: "하절기 09:00~18:00 / 동절기 09:00~17:00", restDate: null },
      tuesday10am
    ),
    null
  );
  assert.equal(
    getHomeOpenStatus(
      { hours: "하절기 09:00~18:00 / 동절기 09:00~17:00", restDate: null },
      monday8pm
    )?.state,
    "closed_for_day"
  );
  assert.equal(
    getHomeOpenStatus({ hours: "상시 개방", restDate: null }, tuesday10am)?.state,
    "always"
  );
});

test("판단 배지는 근거와 운영 정보가 모두 확인될 때만 오늘 방문 가능으로 표시한다", () => {
  const evidence = [{ key: "restroom" as const, label: "화장실", value: "장애인 화장실 있음" }];
  const confirmed = place({
    accessibility: evidence,
    hours: "09:00~18:00",
    restDate: "매주 월요일"
  });
  assert.equal(getHomePlaceVerdict(confirmed, [], 0, tuesday10am).label, "오늘 방문 가능");
  assert.equal(getHomePlaceVerdict(confirmed, [], 0, monday10am).tone, "check");
  assert.equal(getHomePlaceVerdict(confirmed, [], 0, null).tone, "check");
  assert.equal(
    getHomePlaceVerdict(place({ accessibility: evidence }), [], 0, tuesday10am).tone,
    "check"
  );
  assert.equal(getHomePlaceVerdict(place(), [], 0, tuesday10am).label, "정보 미확인");
  assert.equal(
    getHomePlaceVerdict(
      place({ accessibility: evidence, hours: "시설별로 상이함", restDate: "연중무휴" }),
      [],
      0,
      tuesday10am
    ).tone,
    "check"
  );
  assert.ok(getHomePlaceVerdict(confirmed, [], 0, tuesday10am).evidence?.includes("화장실"));
});
