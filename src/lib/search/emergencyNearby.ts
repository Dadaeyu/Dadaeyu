// 지도 "비상시 주변시설" — 지도 중심 근처 병원·약국·관광안내소를 카카오 로컬 API 로 찾는다.
// 서버 라우트(/api/kakao-search/nearby)와 화면이 같이 쓰는 순수 로직.

export const EMERGENCY_KINDS = ["hospital", "pharmacy", "tourinfo"] as const;
export type EmergencyKind = (typeof EMERGENCY_KINDS)[number];

export const EMERGENCY_KIND_CONFIG: Record<
  EmergencyKind,
  {
    label: string;
    short: string;
    color: string;
    /** 카테고리 검색 코드 (없으면 keyword 검색) */
    categoryCode?: string;
    keyword?: string;
    radius: number;
  }
> = {
  hospital: { label: "병원", short: "병", color: "#dc2626", categoryCode: "HP8", radius: 2000 },
  pharmacy: { label: "약국", short: "약", color: "#16a34a", categoryCode: "PM9", radius: 2000 },
  tourinfo: {
    label: "관광안내소",
    short: "안",
    color: "#2563eb",
    keyword: "관광안내소",
    radius: 5000
  }
};

export function isEmergencyKind(value: unknown): value is EmergencyKind {
  return typeof value === "string" && (EMERGENCY_KINDS as readonly string[]).includes(value);
}

/** 대한민국 대략 범위 밖 좌표는 거절한다(오입력·남용 방지). */
export function isValidSearchCenter(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 33 &&
    lat <= 39 &&
    lng >= 124 &&
    lng <= 132
  );
}

export function buildKakaoNearbyUrl(kind: EmergencyKind, lat: number, lng: number): string {
  const config = EMERGENCY_KIND_CONFIG[kind];
  const params = new URLSearchParams({
    x: String(lng),
    y: String(lat),
    radius: String(config.radius),
    sort: "distance",
    size: "15"
  });
  if (config.categoryCode) {
    params.set("category_group_code", config.categoryCode);
    return `https://dapi.kakao.com/v2/local/search/category.json?${params}`;
  }
  params.set("query", config.keyword ?? config.label);
  return `https://dapi.kakao.com/v2/local/search/keyword.json?${params}`;
}

export type EmergencyPlace = {
  id: string;
  kind: EmergencyKind;
  name: string;
  lat: number;
  lng: number;
  phone: string | null;
  address: string | null;
  /** 지도 중심에서의 거리(m) */
  distanceM: number | null;
  placeUrl: string | null;
};

type KakaoDocument = {
  id?: string;
  place_name?: string;
  x?: string;
  y?: string;
  phone?: string;
  road_address_name?: string;
  address_name?: string;
  distance?: string;
  place_url?: string;
};

export function normalizeEmergencyDocuments(
  kind: EmergencyKind,
  documents: KakaoDocument[]
): EmergencyPlace[] {
  const places: EmergencyPlace[] = [];
  for (const doc of documents) {
    const lat = Number(doc.y);
    const lng = Number(doc.x);
    if (!doc.id || !doc.place_name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const distance = Number(doc.distance);
    const placeUrl =
      typeof doc.place_url === "string" && /^https?:\/\//u.test(doc.place_url)
        ? doc.place_url
        : null;
    places.push({
      id: `emg_${kind}_${doc.id}`,
      kind,
      name: doc.place_name,
      lat,
      lng,
      phone: doc.phone?.trim() || null,
      address: doc.road_address_name?.trim() || doc.address_name?.trim() || null,
      distanceM: doc.distance && Number.isFinite(distance) ? distance : null,
      placeUrl
    });
  }
  return places.sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity));
}

export function formatDistance(distanceM: number | null): string {
  if (distanceM == null) return "거리 미확인";
  if (distanceM < 1000) return `${Math.round(distanceM)}m`;
  return `${(distanceM / 1000).toFixed(1)}km`;
}
