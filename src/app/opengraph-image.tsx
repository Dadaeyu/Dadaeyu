import { getSiteUrl } from "@/lib/siteUrl";
import { buildDefaultOgPayload } from "@/lib/seo/ogCardData";
import { OG_IMAGE_CONTENT_TYPE, OG_IMAGE_SIZE, renderDadaeyuOgImage } from "@/lib/seo/ogCard";

export const alt = "다대유 - 대전 무장애 여행 가이드";
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

export default async function OpenGraphImage() {
  const domainLabel = getSiteUrl().replace(/^https?:\/\//u, "");
  return renderDadaeyuOgImage(buildDefaultOgPayload(domainLabel));
}
