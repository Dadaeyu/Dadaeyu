import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getServerSupabaseConfig } from "@/lib/supabase/config";
import {
  buildKakaoNearbyUrl,
  EMERGENCY_KIND_CONFIG,
  isEmergencyKind,
  isValidSearchCenter,
  normalizeEmergencyDocuments,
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
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";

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

// 지도 "비상·편의 안전망" 프록시 — 전동휠체어 급속충전기·개방 장애인 화장실·병원·약국·관광안내소를
// 지도 중심(lat, lng) 기준 거리순으로 돌려준다.
export async function GET(request: Request) {
  const rate = checkRateLimit("kakao-nearby", getClientIp(request), {
    limit: 60,
    windowMs: 60_000
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  if (!isEmergencyKind(kind)) {
    return NextResponse.json(
      { error: "kind must be charger|toilet|hospital|pharmacy|tourinfo" },
      { status: 400 }
    );
  }
  if (!isValidSearchCenter(lat, lng)) {
    return NextResponse.json({ error: "invalid lat/lng" }, { status: 400 });
  }

  const now = new Date();
  const checkedAt = now.toISOString();
  const kakaoRestKey = process.env.KAKAO_REST_API_KEY;

  if (kind === "charger") {
    const curated = findNearbyDaejeonChargers(
      lat,
      lng,
      EMERGENCY_KIND_CONFIG.charger.radius,
      now,
      await isKstHoliday(now)
    );
    if (!kakaoRestKey) {
      return NextResponse.json({ kind, places: curated, checkedAt });
    }
    try {
      const kakaoExtras = (await fetchKakaoNearby("charger", lat, lng, kakaoRestKey)).map((p) => ({
        ...p,
        availability: "unknown" as const,
        badges: ["전동휠체어 충전"],
        sourceLabel: "카카오맵"
      }));
      return NextResponse.json({
        kind,
        places: mergeSafetyPlaces(curated, kakaoExtras).slice(0, 15),
        checkedAt
      });
    } catch {
      return NextResponse.json({ kind, places: curated, checkedAt });
    }
  }

  if (kind === "toilet") {
    const radius = EMERGENCY_KIND_CONFIG.toilet.radius;
    const curated = findNearbyDaejeonToilets(lat, lng, radius, now, await isKstHoliday(now));
    const dbToilets = await fetchSupabaseAccessibleToilets(lat, lng, radius);
    const merged = mergeSafetyPlaces(curated, dbToilets);
    return NextResponse.json({ kind, places: merged.slice(0, 15), checkedAt });
  }

  if (!kakaoRestKey) {
    return NextResponse.json({ error: "주변 시설 검색이 설정되지 않았습니다." }, { status: 500 });
  }

  try {
    const places = await fetchKakaoNearby(kind, lat, lng, kakaoRestKey);
    return NextResponse.json({ kind, places, checkedAt });
  } catch {
    return NextResponse.json({ error: "주변 시설을 찾지 못했습니다." }, { status: 502 });
  }
}
