import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getServerSupabaseConfig } from "@/lib/supabase/config";
import {
  buildKakaoNearbyUrl,
  EMERGENCY_KIND_CONFIG,
  normalizeEmergencyDocuments,
  type EmergencyKind,
  type EmergencyPlace
} from "@/lib/search/emergencyNearby";
import {
  computeDistanceM,
  extractRestroomBadges,
  findNearbyDaejeonChargers,
  findNearbyDaejeonToilets,
  isConfirmedRestroomText,
  mergeSafetyPlaces
} from "@/lib/search/daejeonSafetyFacilities";
import { isKstHoliday } from "@/lib/search/holiday";

export class NearbyFacilityConfigError extends Error {}

type ToiletPlaceRow = {
  contentid: string;
  title: string | null;
  addr1: string | null;
  mapx: number | string | null;
  mapy: number | string | null;
};

type ToiletBarrierfreeRow = {
  contentid: string;
  restroom: string | null;
};

async function fetchKakaoNearby(
  kind: "charger" | "toilet" | "hospital" | "pharmacy" | "tourinfo",
  lat: number,
  lng: number,
  kakaoRestKey: string
): Promise<EmergencyPlace[]> {
  const res = await fetch(buildKakaoNearbyUrl(kind, lat, lng), {
    headers: { Authorization: `KakaoAK ${kakaoRestKey}` },
    cache: "no-store"
  });
  if (!res.ok) {
    throw new Error(`kakao_status_${res.status}`);
  }
  const data = (await res.json()) as { documents?: unknown[] };
  return normalizeEmergencyDocuments(
    kind,
    Array.isArray(data.documents)
      ? (data.documents as Parameters<typeof normalizeEmergencyDocuments>[1])
      : []
  );
}

async function fetchSupabaseAccessibleToilets(
  lat: number,
  lng: number,
  radiusM: number
): Promise<EmergencyPlace[]> {
  const config = getServerSupabaseConfig();
  if (!config) return [];

  try {
    const supabase = createClient(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: bfRows, error: bfError } = await supabase
      .from("tb_place_barrierfree")
      .select("contentid,restroom")
      .not("restroom", "is", null)
      .limit(600);

    if (bfError || !Array.isArray(bfRows)) return [];

    const restroomById = new Map<string, string>();
    for (const row of bfRows as ToiletBarrierfreeRow[]) {
      if (isConfirmedRestroomText(row.restroom)) {
        restroomById.set(String(row.contentid), row.restroom!.trim());
      }
    }
    if (restroomById.size === 0) return [];

    const ids = [...restroomById.keys()].slice(0, 300);
    const { data: placeRows, error: placeError } = await supabase
      .from("tb_place")
      .select("contentid,title,addr1,mapx,mapy")
      .in("contentid", ids)
      .eq("use_yn", "Y")
      .or("delete_yn.is.null,delete_yn.eq.N");

    if (placeError || !Array.isArray(placeRows)) return [];

    const results: EmergencyPlace[] = [];
    for (const row of placeRows as ToiletPlaceRow[]) {
      const pLat = Number(row.mapy);
      const pLng = Number(row.mapx);
      const title = row.title?.trim();
      if (!title || !Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;
      const dist = computeDistanceM(lat, lng, pLat, pLng);
      if (dist > radiusM) continue;
      const restroomText = restroomById.get(String(row.contentid)) ?? "";
      results.push({
        id: `emg_toilet_db_${row.contentid}`,
        kind: "toilet",
        name: `${title} 장애인화장실`,
        lat: pLat,
        lng: pLng,
        phone: null,
        address: row.addr1?.trim() || null,
        distanceM: dist,
        placeUrl: `https://map.kakao.com/link/map/${encodeURIComponent(title)},${pLat},${pLng}`,
        availability: "unknown",
        badges: extractRestroomBadges(restroomText),
        note: restroomText.slice(0, 110),
        sourceLabel: "다대유 무장애 DB"
      });
    }
    return results
      .sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity))
      .slice(0, 12);
  } catch {
    return [];
  }
}

/** 전동휠체어 충전기·개방 장애인 화장실·병원·약국·관광안내소를 거리순으로 찾는다. */
export async function fetchNearbyFacilities(
  kind: EmergencyKind,
  lat: number,
  lng: number,
  now: Date
): Promise<EmergencyPlace[]> {
  const kakaoRestKey = process.env.KAKAO_REST_API_KEY;

  if (kind === "charger") {
    const curated = findNearbyDaejeonChargers(
      lat,
      lng,
      EMERGENCY_KIND_CONFIG.charger.radius,
      now,
      await isKstHoliday(now)
    );
    if (!kakaoRestKey) return curated;
    try {
      const kakaoExtras = (await fetchKakaoNearby("charger", lat, lng, kakaoRestKey)).map((p) => ({
        ...p,
        availability: "unknown" as const,
        badges: ["전동휠체어 충전"],
        sourceLabel: "카카오맵"
      }));
      return mergeSafetyPlaces(curated, kakaoExtras).slice(0, 15);
    } catch {
      return curated;
    }
  }

  if (kind === "toilet") {
    const radius = EMERGENCY_KIND_CONFIG.toilet.radius;
    const curated = findNearbyDaejeonToilets(lat, lng, radius, now, await isKstHoliday(now));
    const dbToilets = await fetchSupabaseAccessibleToilets(lat, lng, radius);
    return mergeSafetyPlaces(curated, dbToilets).slice(0, 15);
  }

  if (!kakaoRestKey) throw new NearbyFacilityConfigError("KAKAO_REST_API_KEY is missing");
  return fetchKakaoNearby(kind, lat, lng, kakaoRestKey);
}
