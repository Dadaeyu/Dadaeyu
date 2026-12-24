import assert from "node:assert/strict";
import test from "node:test";
import {
  detectDeterministicAccessibilityNeeds,
  filterRowsWithStrollerStepFreeFallback,
  isIndoorOrWeatherQuery,
  resolveEffectiveAccessibilityNeeds,
  selectEvidenceAwareRankedRows,
  shouldFilterRowsByAccessibilityEvidence
} from "./retrievalPolicy.ts";
import {
  extractExplicitChatCategories,
  extractExplicitChatTheme,
  filterRowsByExplicitCategories
} from "./topicRelevance.ts";

type SampleRow = {
  id: string;
  title: string;
  category: string;
  metadata: {
    accessibility: Record<string, string>;
  };
};

const SAMPLE_DAEJEON_ROWS: SampleRow[] = [
  // 상위 5개에 근거 없는 장소가 몰려 있는 시나리오 재현
  ...Array.from({ length: 5 }, (_, index) => ({
    id: `unverified-${index + 1}`,
    title: `미확인 장소 ${index + 1}`,
    category: "문화시설",
    metadata: { accessibility: { parking: "일반 주차장 있음" } }
  })),
  {
    id: "child-center",
    title: "대전어린이회관",
    category: "문화시설",
    metadata: {
      accessibility: {
        exit: "주출입구는 단차가 없어 휠체어 접근 가능함",
        elevator: "엘리베이터 있음",
        stroller: "유모차 대여 가능",
        restroom: "장애인 화장실 있음",
        parking: "장애인 전용 주차구역 있음"
      }
    }
  },
  {
    id: "science-museum",
    title: "국립중앙과학관",
    category: "문화시설",
    metadata: {
      accessibility: {
        exit: "주출입구 경사로 있음",
        elevator: "엘리베이터 있음",
        stroller: "유모차 무료 대여 가능",
        braileblock: "점자블록 있음",
        signguide: "수어 안내 있음",
        restroom: "장애인 화장실 있음"
      }
    }
  },
  {
    id: "hanbat-arboretum",
    title: "한밭수목원",
    category: "관광지",
    metadata: {
      accessibility: {
        route: "주출입구까지 단차 없는 접근로 있음",
        publictransport: "저상버스 정류장 가까움",
        stroller: "유모차 대여 가능",
        restroom: "장애인 화장실 있음",
        parking: "장애인 전용 주차구역 있음"
      }
    }
  },
  {
    id: "seongsimdang-dcc",
    title: "성심당 DCC점",
    category: "음식점",
    metadata: {
      accessibility: {
        exit: "주출입구 단차 없음",
        parking: "장애인 전용 주차구역 있음"
      }
    }
  }
];

test("실내 여행지 질문이 문화시설을 배제하지 않고 날씨/실내 민감 질문으로 인식된다", () => {
  const query = "휠체어로 갈만한 대전 실내 여행지 추천해줘";
  const categories = extractExplicitChatCategories(query);

  assert.deepEqual(categories, []);
  assert.equal(isIndoorOrWeatherQuery(query), true);
  assert.deepEqual(detectDeterministicAccessibilityNeeds(query), ["wheelchair"]);

  const filteredByCategory = filterRowsByExplicitCategories(SAMPLE_DAEJEON_ROWS, categories);
  const selected = selectEvidenceAwareRankedRows({
    rankedRows: filteredByCategory,
    analysis: {
      intent: "recommend_place",
      accessibility_needs: ["wheelchair"],
      place_name: null
    },
    seenPlaceTitles: [],
    limit: 5
  });

  assert.ok(selected.length >= 3);
  assert.ok(selected.some((row) => row.title === "대전어린이회관"));
  assert.ok(selected.some((row) => row.title === "국립중앙과학관"));
});

test("상위 5개 후보에 근거가 없어도 6번째 이후 근거 확인 장소가 자동으로 승격된다 (유모차 문화시설 칩)", () => {
  const query = "유모차로 갈만한 문화시설";
  const categories = extractExplicitChatCategories(query);
  assert.deepEqual(categories, ["문화시설"]);

  const categoryRows = filterRowsByExplicitCategories(SAMPLE_DAEJEON_ROWS, categories);
  const selected = selectEvidenceAwareRankedRows({
    rankedRows: categoryRows,
    analysis: {
      intent: "recommend_place",
      accessibility_needs: detectDeterministicAccessibilityNeeds(query),
      place_name: null
    },
    seenPlaceTitles: [],
    limit: 5
  });

  assert.deepEqual(
    selected.map((row) => row.title),
    ["대전어린이회관", "국립중앙과학관"]
  );
});

test("프로필에 다른 장애 조건이 저장돼 있어도 명시적 유모차 질문은 충돌로 0건이 되지 않는다", () => {
  const effectiveNeeds = resolveEffectiveAccessibilityNeeds({
    classifiedNeeds: ["stroller"],
    profileNeeds: ["wheelchair", "visual_impairment", "hearing_impairment"],
    message: "유모차로 갈만한 문화시설"
  });

  assert.deepEqual(effectiveNeeds, ["stroller"]);
});

test("질문에 명시적 접근성 조건이 없을 때는 프로필 저장 조건을 그대로 이어받는다", () => {
  const effectiveNeeds = resolveEffectiveAccessibilityNeeds({
    classifiedNeeds: [],
    profileNeeds: ["wheelchair", "accessible_toilet"],
    message: "비 오는 날 대전 실내 여행지 추천해줘"
  });

  assert.deepEqual(effectiveNeeds, ["wheelchair", "accessible_toilet"]);
});

test("특정 장소 가능 여부 질문(place_name 명시)은 일부 항목이 미확인이어도 장소 자체를 삭제하지 않는다", () => {
  assert.equal(
    shouldFilterRowsByAccessibilityEvidence({
      intent: "check_accessibility",
      accessibility_needs: ["stroller"],
      place_name: "성심당 DCC점"
    }),
    false
  );
  assert.equal(
    shouldFilterRowsByAccessibilityEvidence({
      intent: "recommend_place",
      accessibility_needs: ["stroller"],
      place_name: null
    }),
    true
  );
});

test("대표 질문 20종이 의도한 범주·테마·접근성 조건으로 정확히 해석되고 근거 장소를 찾는다", () => {
  const cases: Array<{
    query: string;
    expectedNeeds?: string[];
    expectedTheme?: "bakery" | null;
    expectedIndoor?: boolean;
    expectMatches?: boolean;
  }> = [
    {
      query: "휠체어로 갈만한 대전 실내 여행지 추천해줘",
      expectedNeeds: ["wheelchair"],
      expectedIndoor: true,
      expectMatches: true
    },
    { query: "유모차로 갈만한 문화시설", expectedNeeds: ["stroller"], expectMatches: true },
    {
      query: "비 오는 날 휠체어로 갈만한 곳 추천해줘",
      expectedNeeds: ["wheelchair"],
      expectedIndoor: true,
      expectMatches: true
    },
    { query: "대전어린이회관 휠체어 가능해?", expectedNeeds: ["wheelchair"], expectMatches: true },
    {
      query: "성심당 휠체어로 가기 편한 곳 알려줘",
      expectedNeeds: ["wheelchair"],
      expectedTheme: "bakery",
      expectMatches: true
    },
    { query: "유명한 빵집 추천해줘", expectedTheme: "bakery", expectMatches: true },
    { query: "어르신 모시고 가기 좋은 대전 공원", expectedNeeds: ["elderly"], expectMatches: true },
    {
      query: "부모님과 계단 없이 둘러볼 곳 추천",
      expectedNeeds: ["elderly", "step_free"],
      expectMatches: true
    },
    {
      query: "시각장애인 점자 안내 있는 박물관",
      expectedNeeds: ["visual_impairment"],
      expectMatches: true
    },
    {
      query: "청각장애인 수어 안내 있는 문화시설",
      expectedNeeds: ["hearing_impairment"],
      expectMatches: true
    },
    {
      query: "장애인 화장실 있는 대전 관광지",
      expectedNeeds: ["accessible_toilet"],
      expectMatches: true
    },
    {
      query: "장애인 주차장 있는 수목원 추천",
      expectedNeeds: ["accessible_parking"],
      expectMatches: true
    },
    {
      query: "저상버스로 갈 수 있는 대전 여행지",
      expectedNeeds: ["public_transport"],
      expectMatches: true
    },
    {
      query: "아기랑 수유실 있는 실내 과학관",
      expectedNeeds: ["stroller"],
      expectedIndoor: true,
      expectMatches: true
    },
    { query: "단차 없는 대전 미술관 추천", expectedNeeds: ["step_free"], expectMatches: true },
    { query: "경사로 있는 문화시설 어디야?", expectedNeeds: ["step_free"], expectMatches: true },
    { query: "오늘 날씨 안 좋은데 실내 추천해줘", expectedIndoor: true, expectMatches: true },
    {
      query: "폭염에 어르신이 실내에서 쉴 곳",
      expectedNeeds: ["elderly"],
      expectedIndoor: true,
      expectMatches: true
    },
    { query: "영유아 동반 유모차 산책 코스", expectedNeeds: ["stroller"], expectMatches: true },
    {
      query: "대전 빵지순례 휠체어 접근 가능한 곳",
      expectedNeeds: ["wheelchair"],
      expectedTheme: "bakery",
      expectMatches: true
    }
  ];

  for (const item of cases) {
    const needs = detectDeterministicAccessibilityNeeds(item.query);
    if (item.expectedNeeds) {
      for (const expected of item.expectedNeeds) {
        assert.ok(
          needs.includes(expected),
          `"${item.query}" should detect ${expected}, got ${needs.join(",")}`
        );
      }
    }
    if (item.expectedTheme !== undefined) {
      assert.equal(extractExplicitChatTheme(item.query), item.expectedTheme, item.query);
    }
    if (item.expectedIndoor !== undefined) {
      assert.equal(isIndoorOrWeatherQuery(item.query), item.expectedIndoor, item.query);
    }
    if (item.expectMatches) {
      const categories = extractExplicitChatCategories(item.query);
      const categoryRows = filterRowsByExplicitCategories(SAMPLE_DAEJEON_ROWS, categories);
      const selected = selectEvidenceAwareRankedRows({
        rankedRows: categoryRows,
        analysis: {
          intent: "recommend_place",
          accessibility_needs: needs,
          place_name: null
        },
        seenPlaceTitles: [],
        limit: 5
      });
      assert.ok(selected.length > 0, `"${item.query}" should return at least 1 grounded place`);
    }
  }
});

test("대전어린이회관 질문은 관광지 범주를 배제하지 않는다", () => {
  assert.deepEqual(extractExplicitChatCategories("대전어린이회관 휠체어 가능해?"), []);
});

test("유모차 대여 문구가 없는 문화시설만 있을 때는 단차 없는(step_free) 문화시설로 안전 폴백한다", () => {
  const stepFreeOnlyMuseum = [
    {
      id: "art-museum",
      title: "대전시립미술관",
      category: "문화시설",
      metadata: {
        accessibility: {
          exit: "주출입구는 단차가 없어 휠체어 접근 가능함",
          elevator: "엘리베이터 있음"
        }
      }
    }
  ];

  const result = filterRowsWithStrollerStepFreeFallback(stepFreeOnlyMuseum, ["stroller"]);
  assert.deepEqual(
    result.map((row) => row.title),
    ["대전시립미술관"]
  );
});
