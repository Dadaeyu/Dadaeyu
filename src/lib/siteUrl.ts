/**
 * 서비스 대표 도메인(canonical / sitemap / robots / OG 메타데이터 공통).
 * 정식 도메인 연결 시 NEXT_PUBLIC_SITE_URL 을 지정하면 전역에 자동 반영된다.
 */
export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : "");
  const cleaned = raw.replace(/\/+$/u, "");
  return /^https?:\/\//u.test(cleaned) ? cleaned : "https://dadaeyu.vercel.app";
}
