import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPreferenceFilters,
  mapAccessibilityNeedsToFilterCodes,
  mapThemePreferencesToFilterCodes,
  shouldAutoApplyPreferenceFilters
} from "./preferenceFilters.ts";

const accessOptions = [
  { code: "PH", name: "지체장애" },
  { code: "VI", name: "시각장애" },
  { code: "HI", name: "청각장애" }
];
const themeOptions = [
  { code: "NA", name: "자연관광" },
  { code: "HS", name: "역사관광" },
  { code: "VE", name: "문화관광" },
  { code: "FD", name: "음식" },
  { code: "EV", name: "축제/공연/행사" },
  { code: "LS", name: "레저스포츠" }
];

test("저장된 접근성 니즈 이름을 지도 필터 코드로 바꾸고, 필터에 없는 항목은 뺀다", () => {
  assert.deepEqual(
    mapAccessibilityNeedsToFilterCodes(["지체장애", "고령자", "시각 장애"], accessOptions),
    ["PH", "VI"]
  );
  assert.deepEqual(mapAccessibilityNeedsToFilterCodes(null, accessOptions), []);
});

test("CONTENTTYPE 선호 테마를 가까운 지도 테마 코드로 연결한다", () => {
  assert.deepEqual(
    mapThemePreferencesToFilterCodes(
      ["관광지", "문화시설", "음식점", "축제공연행사", "레포츠", "여행코스"],
      themeOptions
    ),
    ["NA", "HS", "VE", "FD", "EV", "LS"]
  );
  assert.deepEqual(mapThemePreferencesToFilterCodes(["자연관광"], themeOptions), ["NA"]);
});

test("딥링크로 들어왔거나 이미 적용했거나 매칭이 없으면 자동 적용하지 않는다", () => {
  const result = buildPreferenceFilters({
    accessibilityNeeds: ["지체장애"],
    themePreferences: [],
    accessibilityOptions: accessOptions,
    themeOptions
  });
  assert.equal(
    shouldAutoApplyPreferenceFilters({ hasDeepLink: false, alreadyApplied: false, result }),
    true
  );
  assert.equal(
    shouldAutoApplyPreferenceFilters({ hasDeepLink: true, alreadyApplied: false, result }),
    false
  );
  assert.equal(
    shouldAutoApplyPreferenceFilters({ hasDeepLink: false, alreadyApplied: true, result }),
    false
  );
  assert.equal(
    shouldAutoApplyPreferenceFilters({
      hasDeepLink: false,
      alreadyApplied: false,
      result: { accessibility: [], themes: [] }
    }),
    false
  );
});
