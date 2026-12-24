import { NextResponse } from "next/server";
import { isEmergencyKind, isValidSearchCenter } from "@/lib/search/emergencyNearby";
import { fetchNearbyFacilities, NearbyFacilityConfigError } from "@/lib/search/nearbyFacilities";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";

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
  try {
    const places = await fetchNearbyFacilities(kind, lat, lng, now);
    return NextResponse.json({ kind, places, checkedAt });
  } catch (error) {
    return error instanceof NearbyFacilityConfigError
      ? NextResponse.json({ error: "주변 시설 검색이 설정되지 않았습니다." }, { status: 500 })
      : NextResponse.json({ error: "주변 시설을 찾지 못했습니다." }, { status: 502 });
  }
}
