import assert from "node:assert/strict";
import test from "node:test";
import {
  adjustSlotForStart,
  defaultSlotAfter,
  describeScheduleIssues,
  endHourOptions,
  findScheduleIssues,
  isValidHourRange,
  startHourOptions
} from "./schedule.ts";
import { buildCourseCardSpokenLabel, spokenRating } from "./speech.ts";
import {
  buildCourseLegs,
  buildKakaoTransitWebUrl,
  formatStraightDistance,
  transitLegSpokenLabel
} from "./transit.ts";
import { resolveRecommendedCoursePeriod } from "./recommendPeriod.ts";

test("종료 시각은 시작 시각보다 늦어야 유효하다", () => {
  assert.equal(isValidHourRange(9, 10), true);
  assert.equal(isValidHourRange(10, 10), false);
  assert.equal(isValidHourRange(15, 10), false);
  assert.equal(isValidHourRange(-1, 3), false);
  assert.equal(isValidHourRange(22, 24), false);
  assert.equal(isValidHourRange(9.5, 11), false);
});

test("일정 검증은 잘못된 장소의 Day와 순서를 알려준다", () => {
  const issues = findScheduleIssues([
    { day: 1, places: [{ name: "엑스포공원", startHour: 9, endHour: 11 }] },
    {
      day: 2,
      places: [
        { name: "한밭수목원", startHour: 10, endHour: 12 },
        { name: "성심당", startHour: 15, endHour: 10 },
        { name: "대청호", startHour: 18, endHour: 18 }
      ]
    }
  ]);
  assert.deepEqual(
    issues.map((i) => [i.day, i.order, i.name]),
    [
      [2, 2, "성심당"],
      [2, 3, "대청호"]
    ]
  );
  assert.match(issues[0].message, /빨라요/u);
  assert.match(issues[1].message, /같아요/u);
  assert.equal(
    describeScheduleIssues(issues),
    "Day 2 2번째 장소(성심당): 종료 시각이 시작 시각보다 빨라요. 외 1곳도 확인이 필요해요."
  );
  assert.equal(describeScheduleIssues([]), null);
});

test("새 장소 기본 시간대는 자정을 넘기지 않는다", () => {
  assert.deepEqual(defaultSlotAfter(undefined), { startHour: 9, endHour: 10 });
  assert.deepEqual(defaultSlotAfter(14), { startHour: 14, endHour: 15 });
  assert.deepEqual(defaultSlotAfter(23), { startHour: 22, endHour: 23 });
  assert.ok(isValidHourRange(defaultSlotAfter(23).startHour, defaultSlotAfter(23).endHour));
});

test("시작 시각을 종료 이후로 바꾸면 종료를 1시간 뒤로 민다", () => {
  assert.deepEqual(adjustSlotForStart({ startHour: 9, endHour: 12 }, 10), {
    startHour: 10,
    endHour: 12
  });
  assert.deepEqual(adjustSlotForStart({ startHour: 9, endHour: 12 }, 15), {
    startHour: 15,
    endHour: 16
  });
});

test("시각 선택지는 시작 0~22시, 종료는 시작 다음 시각부터", () => {
  const starts = startHourOptions(9);
  assert.equal(starts[0], 0);
  assert.equal(starts.at(-1), 22);
  assert.deepEqual(endHourOptions(20, 21), [21, 22, 23]);
  // 예전에 잘못 저장된 값(종료 8시)도 보이게 맨 앞에 남긴다.
  assert.deepEqual(endHourOptions(20, 8), [8, 21, 22, 23]);
});

test("코스 카드 읽기 문구는 별점과 즐겨찾기 수를 붙여 읽지 않는다(0.01 버그)", () => {
  const label = buildCourseCardSpokenLabel({
    title: "대전 무장애 산책",
    rating: 0,
    likeCount: 1,
    author: "다유",
    authorRole: "user",
    hashtags: ["자연힐링"],
    startDate: "2026-11-03",
    endDate: "2026-11-04",
    placeCount: 4,
    registDate: "2026-10-01T09:00:00+00:00"
  });
  assert.doesNotMatch(label, /0\.01/u);
  assert.doesNotMatch(label, /0\.0/u);
  assert.match(label, /후기 별점 없음, 즐겨찾기 1개/u);
  assert.match(label, /2026년 11월 3일부터 2026년 11월 4일까지/u);
  assert.match(label, /장소 4곳/u);
  assert.match(label, /등록일 2026년 10월 1일/u);
  assert.equal(spokenRating(4.25), "별점 4.3점");
});

test("AI 추천 카드 읽기 문구에는 별점·즐겨찾기가 없다", () => {
  const label = buildCourseCardSpokenLabel({
    title: "빵지순례",
    isAiRecommended: true,
    dayCount: 2,
    placeCount: 8
  });
  assert.equal(label, "AI 추천 코스 빵지순례, 2일 일정, 장소 8곳");
});

test("구간은 좌표가 있는 연속 장소 사이에만 만들어진다", () => {
  const legs = buildCourseLegs([
    { name: "대전역", lat: 36.3323, lng: 127.4342 },
    { name: "성심당 본점", lat: 36.3276, lng: 127.4273 },
    { name: "좌표 없는 곳" },
    { name: "한밭수목원", lat: 36.3671, lng: 127.3886 },
    { name: "엑스포다리", lat: 36.3729, lng: 127.3891 }
  ]);
  assert.deepEqual(
    legs.map((l) => l.fromIndex),
    [0, 3]
  );
  assert.ok(legs[0].straightDistanceM > 700 && legs[0].straightDistanceM < 900);
});

test("대중교통 링크는 카카오맵 traffic 길찾기에 두 좌표를 넘긴다", () => {
  const url = buildKakaoTransitWebUrl({
    from: { name: "대전역, 동광장", lat: 36.3323, lng: 127.4342 },
    to: { name: "한밭수목원", lat: 36.3671, lng: 127.3886 }
  });
  assert.equal(
    url,
    `https://map.kakao.com/link/by/traffic/${encodeURIComponent("대전역  동광장")},36.3323,127.4342/${encodeURIComponent("한밭수목원")},36.3671,127.3886`
  );
  assert.equal(
    transitLegSpokenLabel({
      from: { name: "대전역", lat: 0, lng: 0 },
      to: { name: "한밭수목원", lat: 0, lng: 0 }
    }),
    "대전역에서 한밭수목원까지 대중교통 길찾기, 카카오맵 새 창으로 열림"
  );
  assert.equal(formatStraightDistance(834), "830m");
  assert.equal(formatStraightDistance(4), "10m");
  assert.equal(formatStraightDistance(5230), "5.2km");
});

test("AI 추천 코스 기간 — 고른 날짜를 유지하고, 시작일만 있으면 일수로 종료일을 채운다", () => {
  assert.deepEqual(resolveRecommendedCoursePeriod("2026-11-10", "2026-11-12", 3), {
    startDate: "2026-11-10",
    endDate: "2026-11-12"
  });
  assert.deepEqual(resolveRecommendedCoursePeriod("2026-11-30", "", 2), {
    startDate: "2026-11-30",
    endDate: "2026-12-01"
  });
  assert.deepEqual(resolveRecommendedCoursePeriod("", "2026-11-12", 2), {
    startDate: "2026-11-12",
    endDate: "2026-11-12"
  });
  assert.deepEqual(resolveRecommendedCoursePeriod("", "", 2), {});
  assert.deepEqual(resolveRecommendedCoursePeriod("2026-02-30", "", 1), {});
});

test("코스 등록자: 탈퇴 회원 닉네임은 '탈퇴한 사용자'로 보인다", async () => {
  const { formatCourseAuthorName } = await import("./display.ts");
  assert.equal(formatCourseAuthorName("deleted_7bf986f6b749"), "탈퇴한 사용자");
  assert.equal(formatCourseAuthorName("  다대유관리자 "), "다대유관리자");
  assert.equal(formatCourseAuthorName(null), "알 수 없음");
});

test("코스 기간은 같은 해면 월·일만 뒤에 붙여 한 줄로 줄인다", async () => {
  const { formatCourseDateRange } = await import("./display.ts");
  assert.equal(formatCourseDateRange("2026-08-10", "2026-08-12"), "2026.08.10 – 08.12");
  assert.equal(formatCourseDateRange("2026-08-10", "2026-08-10"), "2026.08.10");
  assert.equal(formatCourseDateRange("2026-12-30", "2027-01-02"), "2026.12.30 – 2027.01.02");
  assert.equal(formatCourseDateRange(null, "2026-08-12T00:00:00"), "2026.08.12");
  assert.equal(formatCourseDateRange(null, null), null);
});

test("코스 카드 미리보기: Day·등록 순 정렬, 사진은 중복 없이 최대 3장", async () => {
  const { buildCoursePreviewStops, pickCollageImages, summarizeRouteStops } =
    await import("./preview.ts");
  const places = new Map([
    [1, { place_id: 1, title: "A", firstimage: "http://tong.visitkorea.or.kr/a.jpg" }],
    [2, { place_id: 2, title: "B", firstimage: "" }],
    [3, { place_id: 3, title: "C", firstimage: "https://tong.visitkorea.or.kr/c.jpg" }]
  ]);
  const stops = buildCoursePreviewStops(
    [
      { course_id: 7, day: 2, detail_id: 5, place_id: 3 },
      { course_id: 7, day: 1, detail_id: 9, place_id: 2 },
      { course_id: 7, day: 1, detail_id: 4, place_id: 1 },
      { course_id: 7, day: 1, detail_id: 10, place_id: 99 }
    ],
    places
  ).get(7);
  assert.deepEqual(
    stops?.map((s) => s.name),
    ["A", "B", "C"]
  );
  assert.deepEqual(pickCollageImages(stops ?? []), [
    "https://tong.visitkorea.or.kr/a.jpg",
    "https://tong.visitkorea.or.kr/c.jpg"
  ]);
  assert.deepEqual(summarizeRouteStops([1, 2, 3, 4, 5, 6], 4), {
    shown: [1, 2, 3],
    hiddenCount: 3
  });
  assert.deepEqual(summarizeRouteStops([1, 2], 4), { shown: [1, 2], hiddenCount: 0 });
});

test("코스 요약: 장소 접근성은 원문 근거가 있을 때만 확인, 없으면 미확인", async () => {
  const { evaluateStopAccessibility } = await import("./summary.ts");
  assert.deepEqual(
    evaluateStopAccessibility({
      restroom: "장애인 화장실 있음(1층)",
      route: "출입구까지 턱이 없어 휠체어 접근 가능함",
      elevator: "엘리베이터 있음"
    }),
    { stepFree: "confirmed", toilet: "confirmed", verdict: "confirmed" }
  );
  assert.equal(
    evaluateStopAccessibility({ restroom: "", route: "출입구까지 경사로 있음" }).verdict,
    "partial"
  );
  assert.equal(evaluateStopAccessibility({ restroom: "장애인 화장실 없음" }).verdict, "restricted");
  assert.equal(evaluateStopAccessibility(null).verdict, "unknown");
});

test("코스 요약: 직선거리는 Day 안 구간만 합치고, 모두 확인돼야 '모두 확인' 판정", async () => {
  const { summarizeCourse, evaluateStopAccessibility } = await import("./summary.ts");
  const ok = evaluateStopAccessibility({
    restroom: "장애인 화장실 있음",
    route: "출입구까지 턱이 없어 휠체어 접근 가능함"
  });
  const days = [
    {
      day: 1,
      places: [
        { name: "대전역", lat: 36.3323, lng: 127.4342, access: ok },
        { name: "성심당 본점", lat: 36.3276, lng: 127.4273, access: ok }
      ]
    },
    {
      day: 2,
      places: [
        { name: "한밭수목원", lat: 36.3671, lng: 127.3886, access: ok },
        { name: "엑스포다리", lat: 36.3729, lng: 127.3891, access: ok }
      ]
    }
  ];
  const all = summarizeCourse(days);
  assert.equal(all.stopCount, 4);
  assert.equal(all.dayCount, 2);
  assert.equal(all.verdict, "all-confirmed");
  assert.equal(all.stepFreeConfirmed, 4);
  assert.equal(all.longestLeg?.day, 1);
  // Day1 끝(성심당) → Day2 시작(수목원) 구간은 더하지 않는다.
  assert.ok(all.totalStraightM! > 1300 && all.totalStraightM! < 1600);

  const partial = summarizeCourse([
    { day: 1, places: [days[0].places[0], { name: "미확인", access: null }] }
  ]);
  assert.equal(partial.verdict, "needs-check");
  assert.equal(partial.stepFreeConfirmed, 1);
  assert.equal(partial.totalStraightM, null);

  const loading = summarizeCourse([{ day: 1, places: [{ name: "불러오는 중" }] }]);
  assert.equal(loading.accessLoaded, false);
  assert.equal(loading.verdict, null);
});
