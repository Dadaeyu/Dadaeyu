import { NextResponse } from "next/server";
import {
  buildKakaoNearbyUrl,
  isEmergencyKind,
  isValidSearchCenter,
  normalizeEmergencyDocuments
} from "@/lib/search/emergencyNearby";

// 지도 "비상시 주변시설" 프록시 — 지도 중심(lat,lng) 근처 병원(HP8)·약국(PM9)·관광안내소(키워드)를
// 거리순으로 돌려준다. REST 키는 서버에서만 쓴다(/api/kakao-search 와 같은 패턴).
export async function GET(request: Request) {
  const kakaoRestKey = process.env.KAKAO_REST_API_KEY;
  if (!kakaoRestKey) {
    return NextResponse.json({ error: "주변 시설 검색이 설정되지 않았습니다." }, { status: 500 });
  }

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind");
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  if (!isEmergencyKind(kind)) {
    return NextResponse.json({ error: "kind must be hospital|pharmacy|tourinfo" }, { status: 400 });
  }
  if (!isValidSearchCenter(lat, lng)) {
    return NextResponse.json({ error: "invalid lat/lng" }, { status: 400 });
  }

  try {
    const res = await fetch(buildKakaoNearbyUrl(kind, lat, lng), {
      headers: { Authorization: `KakaoAK ${kakaoRestKey}` },
      cache: "no-store"
    });
    if (!res.ok) {
      return NextResponse.json({ error: "주변 시설을 찾지 못했습니다." }, { status: 502 });
    }
    const data = (await res.json()) as { documents?: unknown[] };
    const places = normalizeEmergencyDocuments(
      kind,
      Array.isArray(data.documents)
        ? (data.documents as Parameters<typeof normalizeEmergencyDocuments>[1])
        : []
    );
    return NextResponse.json({ kind, places, checkedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "주변 시설을 찾지 못했습니다." }, { status: 502 });
  }
}
