import type { SearchPlace } from "./kakaoSearch.ts";

// 지도 검색 결과 합치기·개수 계산·즐겨찾기 교집합처럼 화면과 무관한 순수 로직.
// usePlaceSearch 훅이 쓰고, node:test 로 바로 검증할 수 있게 React/Next 의존 없이 둔다.

const coordinateKey = (lat: number, lng: number) => `${lat.toFixed(3)}_${lng.toFixed(3)}`;

/**
 * DB(tb_place) 결과 뒤에, 같은 좌표(소수 셋째 자리, 약 100m)에 DB 장소가 없는 카카오 결과만 붙인다.
 * kakaoCount 는 실제로 목록에 더해진 카카오 결과 수 — 헤더의 "검색 결과 N개"에 더해야 한다.
 */
export function mergeDatabaseAndKakaoPlaces(
  databasePlaces: SearchPlace[],
  kakaoPlaces: SearchPlace[]
): { places: SearchPlace[]; kakaoCount: number } {
  const databaseCoordinates = new Set(
    databasePlaces.map((place) => coordinateKey(place.lat, place.lng))
  );
  const uniqueKakaoPlaces = kakaoPlaces.filter(
    (place) => !databaseCoordinates.has(coordinateKey(place.lat, place.lng))
  );
  return {
    places: [...databasePlaces, ...uniqueKakaoPlaces],
    kakaoCount: uniqueKakaoPlaces.length
  };
}

/**
 * 헤더에 보여줄 전체 결과 수. DB 전체 건수(페이지 무관) + 1페이지에 붙는 카카오 결과 수.
 * 예전엔 DB total 만 넘겨서, 카카오 결과만 있을 때 목록엔 장소가 있는데 "0개"로 보였다.
 * 페이지 수 계산(페이징 UI)은 카카오가 1페이지에만 붙으므로 계속 DB total 만 쓴다.
 */
export function computeSearchResultCount({
  databaseTotal,
  kakaoCount
}: {
  databaseTotal: number;
  kakaoCount: number;
}): number {
  const db = Number.isFinite(databaseTotal) && databaseTotal > 0 ? Math.floor(databaseTotal) : 0;
  const kakao = Number.isFinite(kakaoCount) && kakaoCount > 0 ? Math.floor(kakaoCount) : 0;
  return db + kakao;
}

function normalizeForMatch(value: string | undefined | null): string {
  return (value ?? "").replace(/\s+/g, "").toLowerCase();
}

/**
 * "즐겨찾기만 보기"와 검색어를 함께 쓸 때의 교집합 — 즐겨찾기 중 이름·주소에 검색어가 들어간 것만.
 * 검색어가 비어 있으면 그대로 돌려준다. 공백은 무시한다("성심 당" == "성심당").
 */
export function filterPlacesByKeyword(places: SearchPlace[], keyword: string): SearchPlace[] {
  const needle = normalizeForMatch(keyword);
  if (!needle) return places;
  return places.filter(
    (place) =>
      normalizeForMatch(place.name).includes(needle) ||
      normalizeForMatch(place.address).includes(needle)
  );
}
