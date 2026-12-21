// 회원가입·마이페이지에서 저장한 "여행 접근성"·"선호 테마"를 지도 필터 값으로 바꾼다.
//
// - 접근성 니즈(tb_user_preferences.accessibility_needs)는 tb_code BARRIERFREE 그룹의 code_nm(이름)을
//   저장한다. 지도 필터 옵션(/api/codes/filter-options)도 같은 그룹이라, 이름이 같은 옵션의 code 로 바꾼다.
//   (임산부·고령자처럼 지도 필터에서 빠진 항목은 대응 옵션이 없어 자연히 제외된다.)
// - 선호 테마(theme_preferences)는 CONTENTTYPE 그룹(관광지/문화시설/음식점 …) 이름이고, 지도 테마
//   필터는 LCLSSYSTM1(자연관광/문화관광/음식 …) 코드라 그룹이 다르다. 이름이 정확히 같으면 그대로
//   쓰고, 아니면 아래 키워드 대응표로 가장 가까운 지도 테마 코드에 연결한다.

export type FilterCodeOption = { code: string; name: string };

const THEME_KEYWORD_TO_CODES: Array<{ keywords: string[]; codes: string[] }> = [
  { keywords: ["숙박"], codes: ["AC"] },
  { keywords: ["축제", "공연", "행사"], codes: ["EV"] },
  { keywords: ["체험"], codes: ["EX"] },
  { keywords: ["음식", "맛집", "식당"], codes: ["FD"] },
  { keywords: ["역사", "문화재", "유적"], codes: ["HS"] },
  { keywords: ["레포츠", "레저", "스포츠"], codes: ["LS"] },
  { keywords: ["자연", "공원", "산책"], codes: ["NA"] },
  { keywords: ["쇼핑", "시장"], codes: ["SH"] },
  { keywords: ["문화"], codes: ["VE"] },
  { keywords: ["빵"], codes: ["BK"] },
  // Tour API 의 "관광지"(12)는 자연·역사 관광지를 함께 묶는 분류다.
  { keywords: ["관광지"], codes: ["NA", "HS"] }
];

const compact = (value: string) => value.replace(/\s+/g, "");

function uniq(values: string[]): string[] {
  return [...new Set(values)];
}

export function mapAccessibilityNeedsToFilterCodes(
  needs: readonly string[] | null | undefined,
  options: readonly FilterCodeOption[]
): string[] {
  if (!needs?.length || !options.length) return [];
  const byName = new Map(options.map((option) => [compact(option.name), option.code]));
  const validCodes = new Set(options.map((option) => option.code));
  return uniq(
    needs
      .map((need) => byName.get(compact(need)) ?? (validCodes.has(need) ? need : undefined))
      .filter((code): code is string => Boolean(code))
  );
}

export function mapThemePreferencesToFilterCodes(
  preferences: readonly string[] | null | undefined,
  options: readonly FilterCodeOption[]
): string[] {
  if (!preferences?.length || !options.length) return [];
  const byName = new Map(options.map((option) => [compact(option.name), option.code]));
  const validCodes = new Set(options.map((option) => option.code));
  const codes: string[] = [];

  for (const raw of preferences) {
    const name = compact(raw);
    if (!name) continue;
    const exact = byName.get(name) ?? (validCodes.has(raw) ? raw : undefined);
    if (exact) {
      codes.push(exact);
      continue;
    }
    for (const rule of THEME_KEYWORD_TO_CODES) {
      if (rule.keywords.some((keyword) => name.includes(keyword))) {
        codes.push(...rule.codes.filter((code) => validCodes.has(code)));
        break;
      }
    }
  }
  return uniq(codes);
}

export type PreferenceFilterResult = {
  accessibility: string[];
  themes: string[];
};

export function buildPreferenceFilters({
  accessibilityNeeds,
  themePreferences,
  accessibilityOptions,
  themeOptions
}: {
  accessibilityNeeds: readonly string[] | null | undefined;
  themePreferences: readonly string[] | null | undefined;
  accessibilityOptions: readonly FilterCodeOption[];
  themeOptions: readonly FilterCodeOption[];
}): PreferenceFilterResult {
  return {
    accessibility: mapAccessibilityNeedsToFilterCodes(accessibilityNeeds, accessibilityOptions),
    themes: mapThemePreferencesToFilterCodes(themePreferences, themeOptions)
  };
}

/**
 * 지도 진입 시 저장된 설정을 자동 적용해도 되는지. 딥링크(검색어·테마·특정 장소)로 들어왔으면
 * 사용자가 이미 보고 싶은 것을 지정한 것이므로 덮어쓰지 않는다.
 */
export function shouldAutoApplyPreferenceFilters({
  hasDeepLink,
  alreadyApplied,
  result
}: {
  hasDeepLink: boolean;
  alreadyApplied: boolean;
  result: PreferenceFilterResult;
}): boolean {
  if (hasDeepLink || alreadyApplied) return false;
  return result.accessibility.length > 0 || result.themes.length > 0;
}
