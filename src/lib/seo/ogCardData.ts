import { extractBarrierfreeGroups, type PlaceSeoBarrierfreeRow } from "./placeSeo.ts";

export type OgCardPayload = {
  eyebrow: string;
  regionTag: string;
  title: string;
  subtitle: string;
  badges: string[];
  footerNote: string;
  domainLabel: string;
  imageUrl?: string | null;
};

const DAEJEON_DISTRICTS = ["서구", "유성구", "중구", "동구", "대덕구"] as const;

export function extractDaejeonDistrict(address: string | null | undefined): string {
  if (!address) return "대전광역시";
  const matched = DAEJEON_DISTRICTS.find((district) => address.includes(district));
  return matched ? `대전 ${matched}` : "대전광역시";
}

export function extractPlaceOgBadges(
  bf: PlaceSeoBarrierfreeRow | null | undefined,
  maxBadges = 4
): string[] {
  if (!bf) return [];

  const groups = extractBarrierfreeGroups(bf);
  const labels = groups.flatMap((group) => group.items.map((item) => item.label));

  const priorityOrder = [
    "주출입구",
    "접근로",
    "엘리베이터",
    "장애인 화장실",
    "장애인 주차",
    "유모차 대여",
    "수유실",
    "점자블록",
    "수어 안내"
  ];

  const ordered = [
    ...priorityOrder.filter((label) => labels.includes(label)),
    ...labels.filter((label) => !priorityOrder.includes(label))
  ];

  return Array.from(new Set(ordered)).slice(0, maxBadges);
}

export function truncateOgText(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/gu, " ").trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

export function normalizeOgImageUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("https://")) return trimmed;
  if (trimmed.startsWith("http://")) return `https://${trimmed.slice("http://".length)}`;
  return null;
}

export function buildPlaceOgPayload(params: {
  title: string;
  categoryLabel: string;
  address: string | null;
  imageUrl?: string | null;
  barrierfree: PlaceSeoBarrierfreeRow | null;
  domainLabel?: string;
}): OgCardPayload {
  const district = extractDaejeonDistrict(params.address);
  const badges = extractPlaceOgBadges(params.barrierfree, 4);

  return {
    eyebrow: "다대유 · 대전 무장애 여행",
    regionTag: `${district} · ${params.categoryLabel}`,
    title: truncateOgText(params.title, 26),
    subtitle: truncateOgText(
      params.address || "출입구·화장실·주차·충전기 정보를 한눈에 확인해 보세요",
      54
    ),
    badges: badges.length > 0 ? badges : ["무장애 정보 확인", "주변 충전기 안내"],
    footerNote: "출발 전 휠체어·유모차·화장실 정보를 미리 확인하세요",
    domainLabel: params.domainLabel ?? "dadaeyu.vercel.app",
    imageUrl: normalizeOgImageUrl(params.imageUrl)
  };
}

export function buildCourseOgPayload(params: {
  courseName: string;
  stopTitles: string[];
  imageUrl?: string | null;
  flags: {
    hasGait?: boolean;
    hasInfant?: boolean;
    hasBlind?: boolean;
    hasDeaf?: boolean;
  };
  dayCount?: number;
  domainLabel?: string;
}): OgCardPayload {
  const stopCount = params.stopTitles.length;
  const routePreview =
    stopCount > 0
      ? params.stopTitles.slice(0, 3).join(" → ") + (stopCount > 3 ? ` 외 ${stopCount - 3}곳` : "")
      : "대전 무장애 맞춤 여행 일정";

  const badges: string[] = [];
  if (params.flags.hasGait) badges.push("계단 없는 이동");
  if (params.flags.hasInfant) badges.push("유모차 · 영유아");
  if (params.flags.hasBlind) badges.push("시각 지원");
  if (params.flags.hasDeaf) badges.push("청각 지원");

  const dayLabel =
    params.dayCount && params.dayCount > 1 ? `${params.dayCount}일 코스` : "당일 코스";

  return {
    eyebrow: "다대유 · 공유 무장애 코스",
    regionTag: stopCount > 0 ? `대전 ${dayLabel} · ${stopCount}곳` : `대전 ${dayLabel}`,
    title: truncateOgText(params.courseName || "대전 무장애 여행 코스", 26),
    subtitle: truncateOgText(routePreview, 58),
    badges: badges.length > 0 ? badges.slice(0, 4) : ["대전 무장애 동선", "지도·길찾기 연동"],
    footerNote: "링크를 열어 내 코스에 바로 담고 동선을 확인해 보세요",
    domainLabel: params.domainLabel ?? "dadaeyu.vercel.app",
    imageUrl: normalizeOgImageUrl(params.imageUrl)
  };
}

export function buildDefaultOgPayload(domainLabel = "dadaeyu.vercel.app"): OgCardPayload {
  return {
    eyebrow: "다대유 (Dadaeyu)",
    regionTag: "대전광역시 무장애 여행 가이드",
    title: "누구나 편하게 다녀오는 대전 여행",
    subtitle: "신호등 무장애 지도 · 전동휠체어 충전기 · AI 코스 · 다유 챗봇",
    badges: ["휠체어 · 계단 없음", "유모차 · 수유실", "장애인 화장실", "실시간 충전기"],
    footerNote: "휠체어·유모차 이용자부터 어르신까지 헛걸음 없는 대전 여행",
    domainLabel
  };
}

export function collectUniqueOgChars(payload: OgCardPayload): string {
  const combined = [
    payload.eyebrow,
    payload.regionTag,
    payload.title,
    payload.subtitle,
    payload.footerNote,
    payload.domainLabel,
    ...payload.badges,
    "✓"
  ].join("");

  return Array.from(new Set(Array.from(combined))).join("");
}
