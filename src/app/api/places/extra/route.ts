import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { buildPlaceExtraInfo } from "@/lib/place/placeExtraInfo";

// 장소 상세의 "요금·할인·부가정보" — tb_place_detail_normalized 한 행에서 이용요금·할인·주차·
// 유모차·공식 홈페이지·예약 링크를 골라 내려준다. 관광지 유형마다 채워지는 컬럼이 달라
// select("*") 로 받고 buildPlaceExtraInfo 가 있는 값만 고른다(없는 컬럼을 지정하면 쿼리 전체가 실패하므로).
export async function GET(request: Request) {
  const contentId = (new URL(request.url).searchParams.get("contentId") ?? "").trim();
  if (!/^\d{1,20}$/u.test(contentId)) {
    return NextResponse.json({ error: "contentId required" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("tb_place_detail_normalized")
    .select("*")
    .eq("contentid", contentId)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "부가정보를 불러오지 못했습니다." }, { status: 500 });
  }

  return NextResponse.json(buildPlaceExtraInfo(data as Record<string, unknown> | null), {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control": "public, s-maxage=600, stale-while-revalidate=600"
    }
  });
}
