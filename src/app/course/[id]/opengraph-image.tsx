import { createClient } from "@supabase/supabase-js";
import { getSiteUrl } from "@/lib/siteUrl";
import { getPublicSupabaseConfig, getServerSupabaseConfig } from "@/lib/supabase/config";
import { T } from "@/lib/supabase/tables";
import { buildCourseOgPayload, buildDefaultOgPayload } from "@/lib/seo/ogCardData";
import { OG_IMAGE_CONTENT_TYPE, OG_IMAGE_SIZE, renderDadaeyuOgImage } from "@/lib/seo/ogCard";

export const alt = "다대유 공유 무장애 여행 코스";
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;
export const revalidate = 600;

function getReadClient() {
  const serverCfg = getServerSupabaseConfig();
  const cfg = serverCfg.isConfigured ? serverCfg : getPublicSupabaseConfig();
  if (!cfg.isConfigured) return null;
  return createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export default async function CourseOpenGraphImage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const courseId = Number(id);
  const domainLabel = getSiteUrl().replace(/^https?:\/\//u, "");

  const supabase = getReadClient();
  if (!supabase || !Number.isInteger(courseId) || courseId <= 0) {
    return renderDadaeyuOgImage(buildDefaultOgPayload(domainLabel));
  }

  // 공개 코스(open_yn = 'Y')만 OG 카드에 노출해 비공개 코스 정보 유출을 방지한다.
  const { data: course } = await supabase
    .from(T.course)
    .select("course_id,course_nm,open_yn,delete_yn")
    .eq("course_id", courseId)
    .eq("open_yn", "Y")
    .or("delete_yn.is.null,delete_yn.eq.N")
    .maybeSingle();

  if (!course?.course_nm) {
    return renderDadaeyuOgImage(buildDefaultOgPayload(domainLabel));
  }

  const { data: details } = await supabase
    .from(T.courseDetail)
    .select("place_id,day,starthour")
    .eq("course_id", courseId)
    .order("day", { ascending: true })
    .order("starthour", { ascending: true });

  const placeIds = Array.from(
    new Set(
      (details ?? [])
        .map((row) => row.place_id as number | null)
        .filter((pid): pid is number => typeof pid === "number")
    )
  );

  const dayCount = Math.max(
    1,
    ...(details ?? []).map((row) => (typeof row.day === "number" && row.day > 0 ? row.day : 1))
  );

  let stopTitles: string[] = [];
  let heroImageUrl: string | null = null;
  const flags = { hasGait: false, hasInfant: false, hasBlind: false, hasDeaf: false };

  if (placeIds.length > 0) {
    const { data: places } = await supabase
      .from(T.place)
      .select("place_id,title,contentid,firstimage")
      .in("place_id", placeIds);

    const placeById = new Map(
      (places ?? []).map((p) => [
        p.place_id as number,
        {
          title: typeof p.title === "string" ? p.title.trim() : "",
          contentid: p.contentid ? String(p.contentid) : null,
          firstimage:
            typeof p.firstimage === "string" && p.firstimage.trim() ? p.firstimage.trim() : null
        }
      ])
    );

    stopTitles = placeIds.map((pid) => placeById.get(pid)?.title || "").filter(Boolean);
    heroImageUrl = placeIds.map((pid) => placeById.get(pid)?.firstimage).find(Boolean) ?? null;

    const contentIds = placeIds
      .map((pid) => placeById.get(pid)?.contentid)
      .filter((cid): cid is string => Boolean(cid));

    if (contentIds.length > 0) {
      const { data: bfRows } = await supabase
        .from("tb_place_barrierfree")
        .select("has_gait,has_infant,has_blind,has_deaf")
        .in("contentid", contentIds);

      for (const bf of bfRows ?? []) {
        if (bf.has_gait) flags.hasGait = true;
        if (bf.has_infant) flags.hasInfant = true;
        if (bf.has_blind) flags.hasBlind = true;
        if (bf.has_deaf) flags.hasDeaf = true;
      }
    }
  }

  return renderDadaeyuOgImage(
    buildCourseOgPayload({
      courseName: String(course.course_nm).trim(),
      stopTitles,
      imageUrl: heroImageUrl,
      flags,
      dayCount,
      domainLabel
    })
  );
}
