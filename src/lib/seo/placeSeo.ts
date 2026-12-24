export type PlaceSeoBarrierfreeRow = {
  parking?: string | null;
  route?: string | null;
  publictransport?: string | null;
  wheelchair?: string | null;
  exit?: string | null;
  elevator?: string | null;
  restroom?: string | null;
  handicapetc?: string | null;
  braileblock?: string | null;
  helpdog?: string | null;
  guidehuman?: string | null;
  audioguide?: string | null;
  bigprint?: string | null;
  brailepromotion?: string | null;
  guidesystem?: string | null;
  signguide?: string | null;
  videoguide?: string | null;
  stroller?: string | null;
  lactationroom?: string | null;
  babysparechair?: string | null;
};

export type PlaceSeoData = {
  contentId: string;
  title: string;
  address: string | null;
  imageUrl: string | null;
  lat: number | null;
  lng: number | null;
  categoryLabel: string;
  tel: string | null;
  overview: string | null;
  usetime: string | null;
  restdate: string | null;
  usefee: string | null;
  parkingInfo: string | null;
  barrierfree: PlaceSeoBarrierfreeRow | null;
};

export type BarrierfreeGroup = {
  groupTitle: string;
  items: { label: string; value: string }[];
};

const CONTENT_TYPE_LABELS: Record<string, string> = {
  "12": "관광지",
  "14": "문화시설",
  "15": "축제·행사",
  "25": "여행코스",
  "28": "레포츠",
  "32": "숙박",
  "38": "쇼핑",
  "39": "음식점"
};

export function getPlaceCategoryLabel(contentTypeId: string | number | null | undefined): string {
  if (contentTypeId == null) return "대전 여행";
  return CONTENT_TYPE_LABELS[String(contentTypeId)] ?? "대전 여행";
}

export function stripHtmlForSeo(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/<br\s*\/?>/giu, " ")
    .replace(/<[^>]+>/gu, " ")
    .replace(/&nbsp;/giu, " ")
    .replace(/&amp;/giu, "&")
    .replace(/&lt;/giu, "<")
    .replace(/&gt;/giu, ">")
    .replace(/\s+/gu, " ")
    .trim();
  return cleaned || null;
}

function isMeaningfulValue(value: string | null | undefined): value is string {
  const cleaned = stripHtmlForSeo(value);
  if (!cleaned) return false;
  return !/^(없음|미설치|불가|해당\s*없음|-)$/u.test(cleaned);
}

export function extractBarrierfreeGroups(
  bf: PlaceSeoBarrierfreeRow | null | undefined
): BarrierfreeGroup[] {
  if (!bf) return [];

  const defs: { groupTitle: string; fields: [keyof PlaceSeoBarrierfreeRow, string][] }[] = [
    {
      groupTitle: "이동 · 주차 · 출입",
      fields: [
        ["parking", "장애인 주차"],
        ["route", "접근로"],
        ["exit", "주출입구"],
        ["elevator", "엘리베이터"],
        ["wheelchair", "휠체어 대여"],
        ["publictransport", "대중교통"],
        ["handicapetc", "지체장애 기타"]
      ]
    },
    {
      groupTitle: "화장실 · 영유아",
      fields: [
        ["restroom", "장애인 화장실"],
        ["stroller", "유모차 대여"],
        ["lactationroom", "수유실"],
        ["babysparechair", "유아용 보조의자"]
      ]
    },
    {
      groupTitle: "시각 · 청각 지원",
      fields: [
        ["braileblock", "점자블록"],
        ["helpdog", "보조견 동반"],
        ["audioguide", "오디오 가이드"],
        ["guidehuman", "안내요원"],
        ["brailepromotion", "점자 홍보물"],
        ["bigprint", "큰 활자 안내"],
        ["signguide", "수어 안내"],
        ["videoguide", "자막·영상 안내"]
      ]
    }
  ];

  return defs
    .map((group) => ({
      groupTitle: group.groupTitle,
      items: group.fields.flatMap(([key, label]) => {
        const raw = bf[key];
        if (!isMeaningfulValue(raw)) return [];
        const value = stripHtmlForSeo(raw);
        return value ? [{ label, value }] : [];
      })
    }))
    .filter((g) => g.items.length > 0);
}

export function buildPlaceSeoSummary(place: PlaceSeoData, siteUrl: string) {
  const groups = extractBarrierfreeGroups(place.barrierfree);
  const highlightLabels = groups.flatMap((g) => g.items.map((i) => i.label)).slice(0, 4);

  const title = `${place.title} 휠체어·장애인 화장실·주차 안내`;
  const parts = [
    place.address ? `${place.address}` : "대전광역시",
    highlightLabels.length > 0
      ? `${highlightLabels.join(" · ")} 무장애 편의정보 확인`
      : "무장애 편의정보와 방문 안내 확인",
    place.usetime ? `운영시간 ${place.usetime.slice(0, 40)}` : null
  ].filter(Boolean);
  const description = parts.join(" · ");

  const canonicalUrl = `${siteUrl}/place/${encodeURIComponent(place.contentId)}`;

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: place.title,
    url: canonicalUrl,
    description: place.overview ? place.overview.slice(0, 200) : description,
    isAccessibleForFree: place.usefee ? /무료/u.test(place.usefee) : undefined,
    ...(place.imageUrl ? { image: [place.imageUrl] } : {}),
    ...(place.tel ? { telephone: place.tel } : {}),
    ...(place.address
      ? {
          address: {
            "@type": "PostalAddress",
            addressRegion: "대전광역시",
            streetAddress: place.address,
            addressCountry: "KR"
          }
        }
      : {}),
    ...(place.lat != null && place.lng != null
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: place.lat,
            longitude: place.lng
          }
        }
      : {})
  };

  return { title, description, canonicalUrl, groups, jsonLd };
}
