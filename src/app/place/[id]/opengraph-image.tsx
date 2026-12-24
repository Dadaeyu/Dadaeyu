import { createClient } from "@supabase/supabase-js";
import { getSiteUrl } from "@/lib/siteUrl";
import { getPublicSupabaseConfig, getServerSupabaseConfig } from "@/lib/supabase/config";
import {
  getPlaceCategoryLabel,
  stripHtmlForSeo,
  type PlaceSeoBarrierfreeRow
} from "@/lib/seo/placeSeo";
import { buildDefaultOgPayload, buildPlaceOgPayload } from "@/lib/seo/ogCardData";
import { OG_IMAGE_CONTENT_TYPE, OG_IMAGE_SIZE, renderDadaeyuOgImage } from "@/lib/seo/ogCard";

export const alt = "다대유 대전 무장애 장소 안내";
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;
export const revalidate = 3600;

function getReadClient() {
  const serverCfg = getServerSupabaseConfig();
  const cfg = serverCfg.isConfigured ? serverCfg : getPublicSupabaseConfig();
  if (!cfg.isConfigured) return null;
  return createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export default async function PlaceOpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cleanId = id.trim();
  const domainLabel = getSiteUrl().replace(/^https?:\/\//u, "");

  const supabase = getReadClient();
  if (!supabase || !cleanId || cleanId.length > 64) {
    return renderDadaeyuOgImage(buildDefaultOgPayload(domainLabel));
  }

  const { data: placeRow } = await supabase
    .from("tb_place")
    .select("title,addr1,firstimage,contenttypeid")
    .eq("contentid", cleanId)
    .eq("use_yn", "Y")
    .or("delete_yn.is.null,delete_yn.eq.N")
    .maybeSingle();

  if (!placeRow?.title) {
    return renderDadaeyuOgImage(buildDefaultOgPayload(domainLabel));
  }

  const { data: bfRow } = await supabase
    .from("tb_place_barrierfree")
    .select(
      "parking,route,publictransport,wheelchair,exit,elevator,restroom,handicapetc,braileblock,helpdog,guidehuman,audioguide,bigprint,brailepromotion,guidesystem,signguide,videoguide,stroller,lactationroom,babysparechair"
    )
    .eq("contentid", cleanId)
    .maybeSingle();

  const payload = buildPlaceOgPayload({
    title: String(placeRow.title).trim(),
    categoryLabel: getPlaceCategoryLabel(placeRow.contenttypeid as string | number | null),
    address: stripHtmlForSeo(placeRow.addr1 as string | null),
    imageUrl: typeof placeRow.firstimage === "string" ? placeRow.firstimage : null,
    barrierfree: (bfRow as PlaceSeoBarrierfreeRow | null) ?? null,
    domainLabel
  });

  return renderDadaeyuOgImage(payload);
}
