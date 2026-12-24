import { supabase } from "@/lib/supabase";
import {
  mapPlaceKnowledgeRows,
  type BakeryAccessibilityKnowledgeSource,
  type BakeryDetailKnowledgeSource,
  type PlaceKnowledgeRow
} from "@/lib/chat/bakeryKnowledge";
import { getPlaceNameCandidates, rankPlacesByName } from "@/lib/chat/namedPlace";
import { getPlaceCategoryLabel } from "@/lib/seo/placeSeo";

type NamedPlaceRow = {
  contentid: string | number;
  title: string;
  addr1: string | null;
  mapx: string | number | null;
  mapy: string | number | null;
  contenttypeid: string | number | null;
};

/** 질문에 나온 장소 이름을 앱의 장소 DB(tb_place)에서 직접 찾아 챗봇 근거로 돌려준다. */
export async function getNamedPlaceKnowledgeRows(
  placeName: string,
  limit: number
): Promise<PlaceKnowledgeRow[]> {
  // 글자 사이에 %를 넣어 "한밭 수목원"과 "한밭수목원"을 같게 찾고, 정확한 판정은 rankPlacesByName 이 한다.
  const patterns = getPlaceNameCandidates(placeName).map(
    (name) => `title.ilike.*${Array.from(name).join("*")}*`
  );
  if (!patterns.length) return [];

  const { data, error } = await supabase
    .from("tb_place")
    .select("contentid,title,addr1,mapx,mapy,contenttypeid")
    .eq("use_yn", "Y")
    .or("delete_yn.is.null,delete_yn.eq.N")
    .or(patterns.join(","))
    .not("contentid", "is", null)
    .limit(100);
  if (error) throw new Error(`장소 이름 조회 실패: ${error.message}`);

  const places = rankPlacesByName((data ?? []) as NamedPlaceRow[], placeName).slice(0, limit);
  if (!places.length) return [];

  const contentIds = places.map((place) => String(place.contentid));
  const [details, accessibility] = await Promise.all([
    supabase
      .from("tb_place_detail_normalized")
      .select("contentid,overview,tel,usetime,restdate,usefee,parking")
      .in("contentid", contentIds),
    supabase
      .from("tb_place_barrierfree")
      .select(
        "contentid,parking,route,publictransport,wheelchair,exit,elevator,restroom,stroller,lactationroom"
      )
      .in("contentid", contentIds)
  ]);
  // 접근성 조회가 실패했는데 "정보 없음"으로 답하지 않도록 오류로 올린다.
  if (accessibility.error) {
    throw new Error(`장소 접근성 조회 실패: ${accessibility.error.message}`);
  }

  return mapPlaceKnowledgeRows(
    places,
    (details.data ?? []) as BakeryDetailKnowledgeSource[],
    (accessibility.data ?? []) as BakeryAccessibilityKnowledgeSource[],
    (place) => {
      const category = getPlaceCategoryLabel(place.contenttypeid);
      return { category, description: `대전 ${category}`, sourceType: "named_place" };
    }
  );
}
