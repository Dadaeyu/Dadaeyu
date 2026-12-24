import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { ArrowRight, Clock, Compass, MapPin, Phone, Ticket } from "lucide-react";
import { HomePlaceImage } from "@/features/home/HomePlaceImage";
import { getSiteUrl } from "@/lib/siteUrl";
import { safeJsonLdStringify } from "@/lib/security/rateLimit";
import { getPublicSupabaseConfig, getServerSupabaseConfig } from "@/lib/supabase/config";
import {
  buildPlaceSeoSummary,
  getPlaceCategoryLabel,
  stripHtmlForSeo,
  type PlaceSeoBarrierfreeRow,
  type PlaceSeoData
} from "@/lib/seo/placeSeo";

export const revalidate = 3600;

/** 처음 열린 장소 페이지를 저장해 두고 한 시간 동안 다시 쓴다. 빈 배열이 없으면 매번 새로 만든다. */
export function generateStaticParams(): { id: string }[] {
  return [];
}

function getReadClient() {
  const serverCfg = getServerSupabaseConfig();
  const cfg = serverCfg.isConfigured ? serverCfg : getPublicSupabaseConfig();
  if (!cfg.isConfigured) return null;
  return createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

// 메타데이터와 본문이 같은 조회 결과를 함께 쓴다.
const fetchPlaceForSeo = cache(async (id: string): Promise<PlaceSeoData | null> => {
  const cleanId = id.trim();
  if (!cleanId || cleanId.length > 64) return null;

  const supabase = getReadClient();
  if (!supabase) return null;

  const { data: placeRow, error } = await supabase
    .from("tb_place")
    .select("contentid,title,addr1,firstimage,mapx,mapy,contenttypeid")
    .eq("contentid", cleanId)
    .eq("use_yn", "Y")
    .or("delete_yn.is.null,delete_yn.eq.N")
    .maybeSingle();

  // 만든 페이지는 한 시간 저장된다. 일시적인 조회 오류가 "없는 장소"로 저장되지 않게 오류로 끝낸다.
  if (error) throw new Error(`장소 조회 실패: ${error.message}`);
  if (!placeRow?.title) return null;

  const [detailRes, bfRes] = await Promise.all([
    supabase
      .from("tb_place_detail_normalized")
      .select("tel,overview,usetime,restdate,usefee,parking")
      .eq("contentid", cleanId)
      .maybeSingle(),
    supabase
      .from("tb_place_barrierfree")
      .select(
        "parking,route,publictransport,wheelchair,exit,elevator,restroom,handicapetc,braileblock,helpdog,guidehuman,audioguide,bigprint,brailepromotion,guidesystem,signguide,videoguide,stroller,lactationroom,babysparechair"
      )
      .eq("contentid", cleanId)
      .maybeSingle()
  ]);

  const relatedError = detailRes.error ?? bfRes.error;
  if (relatedError) throw new Error(`장소 상세 조회 실패: ${relatedError.message}`);

  const lat = Number(placeRow.mapy);
  const lng = Number(placeRow.mapx);

  return {
    contentId: String(placeRow.contentid),
    title: String(placeRow.title).trim(),
    address: stripHtmlForSeo(placeRow.addr1 as string | null),
    imageUrl:
      typeof placeRow.firstimage === "string" && placeRow.firstimage.trim()
        ? placeRow.firstimage.trim()
        : null,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    categoryLabel: getPlaceCategoryLabel(placeRow.contenttypeid as string | number | null),
    tel: stripHtmlForSeo(detailRes.data?.tel as string | null),
    overview: stripHtmlForSeo(detailRes.data?.overview as string | null),
    usetime: stripHtmlForSeo(detailRes.data?.usetime as string | null),
    restdate: stripHtmlForSeo(detailRes.data?.restdate as string | null),
    usefee: stripHtmlForSeo(detailRes.data?.usefee as string | null),
    parkingInfo: stripHtmlForSeo(detailRes.data?.parking as string | null),
    barrierfree: (bfRes.data as PlaceSeoBarrierfreeRow | null) ?? null
  };
});

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const place = await fetchPlaceForSeo(id);
  if (!place) {
    return {
      title: "장소를 찾을 수 없습니다",
      robots: { index: false, follow: false }
    };
  }

  const siteUrl = getSiteUrl();
  const summary = buildPlaceSeoSummary(place, siteUrl);

  return {
    title: summary.title,
    description: summary.description,
    alternates: { canonical: summary.canonicalUrl },
    openGraph: {
      type: "article",
      url: summary.canonicalUrl,
      title: `${summary.title} | 다대유`,
      description: summary.description
    }
  };
}

export default async function PlaceSeoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const place = await fetchPlaceForSeo(id);
  if (!place) notFound();

  const siteUrl = getSiteUrl();
  const { groups, jsonLd } = buildPlaceSeoSummary(place, siteUrl);
  const mapHref = `/map?contentId=${encodeURIComponent(place.contentId)}&query=${encodeURIComponent(place.title)}&emergency=charger`;

  return (
    <article className="mx-auto max-w-3xl space-y-5 pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(jsonLd) }}
      />

      {/* 브레드크럼 */}
      <nav aria-label="현재 위치" className="text-stone text-caption flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink transition-colors">
          홈
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/map" className="hover:text-ink transition-colors">
          대전 무장애 지도
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink truncate font-semibold">{place.title}</span>
      </nav>

      {/* 대표 카드 */}
      <header className="surface-group overflow-hidden">
        <div className="bg-surface relative aspect-[16/9] w-full overflow-hidden">
          <HomePlaceImage
            src={place.imageUrl}
            alt={place.title}
            className="h-full w-full object-cover"
          />
          <span className="bg-elevated/95 text-ink text-caption absolute top-3 left-3 rounded-md px-2.5 py-1 font-bold backdrop-blur-sm">
            {place.categoryLabel}
          </span>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <h1 className="text-ink text-title break-keep">{place.title}</h1>
            {place.address ? (
              <p className="text-steel text-body mt-1.5 flex items-start gap-1.5 break-keep">
                <MapPin className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{place.address}</span>
              </p>
            ) : null}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Link
              href={mapHref}
              className="pressable bg-accent text-accent-foreground hover:bg-accent-hover text-label inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-4 font-bold"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              지도에서 위치 · 주변 충전기 보기
            </Link>
            <Link
              href={`/course?tab=recommend&place=${encodeURIComponent(place.contentId)}`}
              className="pressable bg-surface text-ink hover:bg-elevated-pressed text-label inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-4 font-semibold"
            >
              이 장소 포함 AI 코스 짜기
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* 무장애 편의 정보 */}
      <section aria-labelledby="barrierfree-heading" className="surface-group space-y-4 p-5 sm:p-6">
        <div>
          <h2 id="barrierfree-heading" className="text-ink text-heading break-keep">
            무장애 편의 정보
          </h2>
          <p className="text-steel text-label mt-0.5 break-keep">
            공공 무장애 관광 데이터 기준입니다. 현장 사정은 변동될 수 있어 방문 전 확인을
            권장합니다.
          </p>
        </div>

        {groups.length > 0 ? (
          <div className="space-y-4">
            {groups.map((group) => (
              <div key={group.groupTitle} className="bg-surface rounded-2xl p-4">
                <h3 className="text-ink text-subheading mb-2.5">{group.groupTitle}</h3>
                <dl className="divide-hairline-soft divide-y">
                  {group.items.map((item) => (
                    <div
                      key={item.label}
                      className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:gap-4"
                    >
                      <dt className="text-steel text-label shrink-0 font-semibold sm:w-32">
                        {item.label}
                      </dt>
                      <dd className="text-ink text-label min-w-0 flex-1 break-keep">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        ) : (
          <p className="bg-surface text-steel text-label rounded-2xl p-4 break-keep">
            등록된 무장애 상세 정보가 아직 없습니다. 방문 전 아래 연락처로 출입구·화장실 여부를
            확인해 주세요.
          </p>
        )}
      </section>

      {/* 방문 안내 (운영시간 · 휴무 · 요금 · 전화) */}
      {place.usetime || place.restdate || place.usefee || place.tel || place.parkingInfo ? (
        <section
          aria-labelledby="visit-info-heading"
          className="surface-group space-y-3 p-5 sm:p-6"
        >
          <h2 id="visit-info-heading" className="text-ink text-heading">
            방문 안내
          </h2>
          <dl className="divide-hairline-soft divide-y">
            {place.usetime ? (
              <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
                <dt className="text-steel text-label flex shrink-0 items-center gap-1.5 font-semibold sm:w-32">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  운영시간
                </dt>
                <dd className="text-ink text-label min-w-0 flex-1 break-keep">{place.usetime}</dd>
              </div>
            ) : null}
            {place.restdate ? (
              <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
                <dt className="text-steel text-label shrink-0 font-semibold sm:w-32">휴무일</dt>
                <dd className="text-ink text-label min-w-0 flex-1 break-keep">{place.restdate}</dd>
              </div>
            ) : null}
            {place.usefee ? (
              <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
                <dt className="text-steel text-label flex shrink-0 items-center gap-1.5 font-semibold sm:w-32">
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  이용요금
                </dt>
                <dd className="text-ink text-label min-w-0 flex-1 break-keep">{place.usefee}</dd>
              </div>
            ) : null}
            {place.parkingInfo ? (
              <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
                <dt className="text-steel text-label shrink-0 font-semibold sm:w-32">주차 안내</dt>
                <dd className="text-ink text-label min-w-0 flex-1 break-keep">
                  {place.parkingInfo}
                </dd>
              </div>
            ) : null}
            {place.tel ? (
              <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
                <dt className="text-steel text-label flex shrink-0 items-center gap-1.5 font-semibold sm:w-32">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  문의 전화
                </dt>
                <dd className="text-ink text-label min-w-0 flex-1">
                  <a
                    href={`tel:${place.tel.replace(/[^\d+]/gu, "")}`}
                    className="text-accent font-semibold underline-offset-2 hover:underline"
                  >
                    {place.tel}
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </section>
      ) : null}

      {/* 장소 소개 */}
      {place.overview ? (
        <section aria-labelledby="overview-heading" className="surface-group space-y-2 p-5 sm:p-6">
          <h2 id="overview-heading" className="text-ink text-heading">
            장소 소개
          </h2>
          <p className="text-slate text-body leading-relaxed break-keep">{place.overview}</p>
        </section>
      ) : null}

      {/* 대전 무장애 여행 가이드 내부 링크 */}
      <aside className="surface-group flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="text-ink text-subheading break-keep">대전 무장애 여행 실전 가이드</p>
          <p className="text-steel text-label mt-0.5 break-keep">
            주말·야간 전동휠체어 충전기와 성심당 지점별 비교도 함께 확인해 보세요.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/guide/chargers"
            className="pressable bg-surface text-ink hover:bg-elevated-pressed text-label inline-flex min-h-11 items-center rounded-xl px-3.5 font-semibold"
          >
            대전 전동휠체어 충전기 총정리
          </Link>
          <Link
            href="/guide/seongsimdang"
            className="pressable bg-surface text-ink hover:bg-elevated-pressed text-label inline-flex min-h-11 items-center rounded-xl px-3.5 font-semibold"
          >
            성심당 4지점 무장애 비교
          </Link>
        </div>
      </aside>
    </article>
  );
}
