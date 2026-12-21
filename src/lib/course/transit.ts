// 코스 장소 사이 구간(leg)별 대중교통 길찾기 링크.
// 다대유 /api/directions 는 도보·자동차만 지원하고 대중교통 경로 데이터가 없다. 그래서 노선·
// 소요시간을 지어내지 않고, 두 장소 좌표를 담아 카카오맵 대중교통 길찾기로 넘긴다.
// 화면에 보여주는 거리는 "직선거리"임을 명시한다(실제 이동 거리와 다르다).

export interface LegStop {
  name: string;
  lat?: number | null;
  lng?: number | null;
}

export interface CourseLeg {
  /** 0부터: fromIndex 번째 장소 → fromIndex+1 번째 장소 */
  fromIndex: number;
  from: { name: string; lat: number; lng: number };
  to: { name: string; lat: number; lng: number };
  straightDistanceM: number;
}

function hasCoord(stop: LegStop): stop is LegStop & { lat: number; lng: number } {
  return (
    typeof stop.lat === "number" &&
    typeof stop.lng === "number" &&
    Number.isFinite(stop.lat) &&
    Number.isFinite(stop.lng) &&
    !(stop.lat === 0 && stop.lng === 0)
  );
}

export function straightDistanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 같은 Day 안에서 바로 이어지는 두 장소 사이 구간. 좌표가 없는 장소가 끼면 그 구간은 건너뛴다. */
export function buildCourseLegs(stops: LegStop[]): CourseLeg[] {
  const legs: CourseLeg[] = [];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (!hasCoord(a) || !hasCoord(b)) continue;
    const from = { name: a.name.trim() || "출발", lat: a.lat, lng: a.lng };
    const to = { name: b.name.trim() || "도착", lat: b.lat, lng: b.lng };
    legs.push({ fromIndex: i, from, to, straightDistanceM: straightDistanceMeters(from, to) });
  }
  return legs;
}

// 카카오맵 웹 링크의 "이름,위도,경도" 구간에서 쉼표·슬래시는 구분자라 이름에서 뺀다.
function linkName(name: string): string {
  return encodeURIComponent(name.replace(/[,/]/gu, " ").trim() || "장소");
}

/** https://map.kakao.com/link/by/traffic/출발,lat,lng/도착,lat,lng — 카카오맵 대중교통 길찾기 */
export function buildKakaoTransitWebUrl(leg: Pick<CourseLeg, "from" | "to">): string {
  const { from, to } = leg;
  return `https://map.kakao.com/link/by/traffic/${linkName(from.name)},${from.lat},${from.lng}/${linkName(to.name)},${to.lat},${to.lng}`;
}

/** 직선거리 표기 — 1km 미만은 10m 단위, 이상은 소수 1자리 km */
export function formatStraightDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "-";
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

/** 구간 링크의 화면 읽기 문구 — 어디서 어디로 가는지와, 카카오맵으로 이동한다는 사실을 함께 알린다. */
export function transitLegSpokenLabel(leg: Pick<CourseLeg, "from" | "to">): string {
  return `${leg.from.name}에서 ${leg.to.name}까지 대중교통 길찾기, 카카오맵 새 창으로 열림`;
}
