import { compactPlaceName, rankPlacesByName } from "./namedPlace.ts";
import {
  evaluateAccessibilityNeeds,
  type AccessibilityNeedEvidence
} from "./accessibilityEvidence.ts";

/** 다유가 답변 근거로 쓰는 장소 한 곳. tb_place·상세·무장애 정보를 합친 것이다. */
export type CatalogPlace = {
  contentId: string;
  title: string;
  category: string;
  district: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  image: string | null;
  overview: string;
  tel: string | null;
  hours: string | null;
  rest: string | null;
  /** 매주 쉬는 요일(1=월 … 7=일) */
  closedWeekdays: number[];
  closedHoliday: boolean;
  fee: string | null;
  parking: string | null;
  menu: string | null;
  eventStart: string | null;
  eventEnd: string | null;
  accessibility: Record<string, string>;
  updatedAt: string | null;
};

export type LatLng = { lat: number; lng: number };

export type CatalogSearch = {
  keywords?: string[];
  categories?: string[];
  district?: string | null;
  indoorOnly?: boolean;
  needs?: string[];
  near?: LatLng | null;
  radiusM?: number;
  excludeTitles?: string[];
  /** YYYYMMDD. 이 날짜 이전에 끝난 행사는 뺀다. */
  today: string;
  limit?: number;
};

export type CatalogHit = {
  place: CatalogPlace;
  distanceM: number | null;
  evidence: AccessibilityNeedEvidence[];
};

const INDOOR_CATEGORIES = new Set(["문화시설", "음식점", "쇼핑"]);
const INDOOR_TEXT = /실내|전시관|박물관|미술관|과학관|아쿠아리움|기념관|도서관|공연장/u;
const DEFAULT_RADIUS_M = 3_000;

export function distanceMeters(from: LatLng, to: LatLng) {
  const rad = Math.PI / 180;
  const dLat = (to.lat - from.lat) * rad;
  const dLng = (to.lng - from.lng) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(6_371_000 * 2 * Math.asin(Math.sqrt(a)));
}

export function getPlacePoint(place: CatalogPlace): LatLng | null {
  return place.lat !== null && place.lng !== null ? { lat: place.lat, lng: place.lng } : null;
}

export function getPlaceEvidence(place: CatalogPlace, needs: readonly string[]) {
  return evaluateAccessibilityNeeds({ metadata: { accessibility: place.accessibility } }, needs);
}

function scoreKeywords(place: CatalogPlace, keywords: string[]) {
  const title = compactPlaceName(place.title);
  const menu = compactPlaceName(place.menu ?? "");
  const overview = compactPlaceName(place.overview);
  return keywords.reduce((score, keyword) => {
    if (title.includes(keyword)) return score + 4;
    if (menu.includes(keyword)) return score + 2;
    return overview.includes(keyword) ? score + 1 : score;
  }, 0);
}

export function searchCatalog(
  places: readonly CatalogPlace[],
  search: CatalogSearch
): CatalogHit[] {
  const keywords = (search.keywords ?? [])
    .map(compactPlaceName)
    .filter((keyword) => keyword.length > 0);
  const excluded = new Set((search.excludeTitles ?? []).map(compactPlaceName));
  const needs = search.needs ?? [];
  const near = search.near ?? null;

  const candidates = places.flatMap((place) => {
    if (excluded.has(compactPlaceName(place.title))) return [];
    if (search.categories?.length && !search.categories.includes(place.category)) return [];
    if (search.district && place.district !== search.district) return [];
    if (place.eventEnd && place.eventEnd < search.today) return [];
    // 기간이 적히지 않은 축제는 언제 열리는지 알 수 없어 추천하지 않는다.
    if (place.category === "축제·행사" && !place.eventEnd) return [];
    if (
      search.indoorOnly &&
      !INDOOR_CATEGORIES.has(place.category) &&
      !INDOOR_TEXT.test(`${place.title} ${place.overview}`)
    ) {
      return [];
    }

    const point = getPlacePoint(place);
    if (near && !point) return [];
    const evidence = getPlaceEvidence(place, needs);
    if (evidence.some((item) => item.status === "restricted")) return [];

    const keywordScore = scoreKeywords(place, keywords);
    if (keywords.length && keywordScore === 0) return [];

    return [
      {
        place,
        evidence,
        keywordScore,
        distanceM: near && point ? distanceMeters(near, point) : null,
        confirmed: evidence.filter((item) => item.status === "confirmed").length,
        richness: (place.image ? 1 : 0) + (place.overview ? 1 : 0) + (place.hours ? 1 : 0)
      }
    ];
  });

  let pool = candidates;
  if (near) {
    const within = candidates.filter(
      (hit) => (hit.distanceM ?? Infinity) <= (search.radiusM ?? DEFAULT_RADIUS_M)
    );
    // 반경 안에 없으면 빈손으로 답하는 대신 거리와 함께 가장 가까운 곳을 돌려준다.
    pool = within.length ? within : candidates;
  }

  return pool
    .sort(
      (a, b) =>
        b.confirmed - a.confirmed ||
        (near ? (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity) : 0) ||
        b.keywordScore - a.keywordScore ||
        b.richness - a.richness ||
        a.place.title.localeCompare(b.place.title, "ko")
    )
    .slice(0, search.limit ?? 8)
    .map(({ place, distanceM, evidence }) => ({ place, distanceM, evidence }));
}

export function findCatalogPlace(places: readonly CatalogPlace[], name: string) {
  const ranked = rankPlacesByName(places, name);
  return { place: ranked[0] ?? null, similar: ranked.slice(1, 5) };
}

/** 이름이 정확히 같은 곳만 찾는다. "대전역"이 "대전역사박물관"으로 잡히지 않게 하기 위함이다. */
export function findExactCatalogPlace(places: readonly CatalogPlace[], name: string) {
  const target = compactPlaceName(name);
  return target ? (places.find((place) => compactPlaceName(place.title) === target) ?? null) : null;
}

/** 방문하는 날 쉬는지 요일·공휴일 자료로 판단한다. 자료가 없으면 unknown. */
export function getVisitDayStatus(place: CatalogPlace, weekday: number, isHoliday: boolean) {
  if (place.closedWeekdays.includes(weekday)) return "closed_day" as const;
  if (isHoliday && place.closedHoliday) return "closed_holiday" as const;
  return place.rest || place.hours ? ("no_closing_found" as const) : ("unknown" as const);
}
