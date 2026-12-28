/** 띄어쓰기·기호 차이를 무시하고 장소 이름을 비교하기 위한 표기. */
export function compactPlaceName(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("ko-KR")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

/** 질문에 나온 이름으로 찾아볼 표기들. "대전 한밭수목원"처럼 지역명이 붙은 경우도 함께 본다. */
export function getPlaceNameCandidates(placeName: string) {
  const full = compactPlaceName(placeName);
  const withoutCity = full.replace(/^대전(?:광역시|시)?/u, "");
  return Array.from(new Set([full, withoutCity])).filter((name) => name.length >= 2);
}

/**
 * 이름이 실제로 맞는 장소만 남기고 가까운 순서로 정렬한다.
 * 완전히 같은 이름 → 그 이름으로 시작 → 이름을 포함, 같은 단계에서는 짧은 이름이 먼저다.
 */
export function rankPlacesByName<T extends { title?: string | null }>(
  places: readonly T[],
  placeName: string
): T[] {
  const candidates = getPlaceNameCandidates(placeName);

  return places
    .flatMap((place) => {
      const title = compactPlaceName(place.title || "");
      const scores = candidates.flatMap((name, index) => {
        if (!title.includes(name)) return [];
        const matchLevel = title === name ? 0 : title.startsWith(name) ? 1 : 2;
        return [matchLevel * 2 + index];
      });
      return scores.length ? [{ place, score: Math.min(...scores), length: title.length }] : [];
    })
    .sort((left, right) => left.score - right.score || left.length - right.length)
    .map(({ place }) => place);
}
