import type { Icon3DName } from "@/components/ui/Icon3D";

/** 장소 대분류(tb_place.lclssystm1, 빵지순례 BK 포함) → 3D 아이콘. 사진 없는 결과 행·카테고리 칩에 쓴다. */
export const CATEGORY_ICON_3D: Record<string, Icon3DName> = {
  AC: "bed",
  BK: "food",
  EV: "party",
  EX: "sparkles",
  FD: "food",
  HS: "museum",
  LS: "bicycle",
  NA: "tree",
  SH: "shopping",
  VE: "camera"
};

/** 접근성 필터 코드(tb_code ACCESSIBILITY) → 3D 아이콘 */
export const ACCESS_ICON_3D: Record<string, Icon3DName> = {
  GT: "wheelchair",
  BD: "eye",
  DF: "ear",
  IF: "baby"
};

/** 카카오 카테고리 문자열("음식점 > 카페")에서 가장 가까운 3D 아이콘 */
export function kakaoCategoryIcon(category?: string): Icon3DName {
  const text = category ?? "";
  if (/음식|카페|베이커리|제과/.test(text)) return "food";
  if (/숙박|호텔|모텔|펜션/.test(text)) return "bed";
  if (/쇼핑|마트|시장|백화점/.test(text)) return "shopping";
  if (/공원|산|수목원|자연/.test(text)) return "tree";
  if (/박물관|미술관|문화|전시/.test(text)) return "museum";
  if (/병원|의원/.test(text)) return "hospital";
  if (/약국/.test(text)) return "pill";
  return "pin";
}
