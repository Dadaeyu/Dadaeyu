import { ImageResponse } from "next/og";
import { getSiteUrl } from "@/lib/siteUrl";
import { collectUniqueOgChars, type OgCardPayload } from "./ogCardData";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630
} as const;

export const OG_IMAGE_CONTENT_TYPE = "image/png";

const MAX_OG_PHOTO_BYTES = 500 * 1024;

async function loadGoogleSubsetFont(text: string, weight: 500 | 700): Promise<ArrayBuffer | null> {
  try {
    const encoded = encodeURIComponent(text);
    const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@${weight}&text=${encoded}`;
    const cssRes = await fetch(cssUrl, {
      headers: {
        // Request TTF instead of WOFF2 so Satori (next/og) can parse it directly
        "User-Agent":
          "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1"
      },
      signal: AbortSignal.timeout(4500),
      cache: "force-cache"
    });
    if (!cssRes.ok) return null;

    const css = await cssRes.text();
    const match = css.match(/src:\s*url\(([^)]+)\)\s*format\(['"](?:truetype|opentype)['"]\)/u);
    if (!match?.[1]) return null;

    const fontRes = await fetch(match[1], {
      signal: AbortSignal.timeout(4500),
      cache: "force-cache"
    });
    if (!fontRes.ok) return null;

    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

async function fetchSafePhotoBuffer(targetUrl: string): Promise<string | null> {
  try {
    const res = await fetch(targetUrl, {
      headers: { Accept: "image/jpeg, image/png" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store"
    });
    if (!res.ok) return null;

    const buf = await res.arrayBuffer();
    if (buf.byteLength < 16 || buf.byteLength > MAX_OG_PHOTO_BYTES) return null;

    const bytes = new Uint8Array(buf);
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    if (!isJpeg && !isPng) return null;

    const mime = isPng ? "image/png" : "image/jpeg";
    return `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
  } catch {
    return null;
  }
}

async function loadPhotoDataUri(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;

  // Next.js Image Optimizer로 828px 경량 JPEG(~80KB)로 축소해 Satori/Resvg 메모리 초과를 방지한다.
  const optimizedUrl = `${getSiteUrl()}/_next/image?url=${encodeURIComponent(url)}&w=828&q=75`;
  const optimized = await fetchSafePhotoBuffer(optimizedUrl);
  if (optimized) return optimized;

  // allowlist 외 호스트인 경우 500KB 이하 경량 사진만 직접 사용
  return fetchSafePhotoBuffer(url);
}

function buildOgImageResponse(
  payload: OgCardPayload,
  fonts: NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"],
  photoDataUri: string | null
) {
  return new ImageResponse(
    <div
      style={{
        width: "1200px",
        height: "630px",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: photoDataUri
          ? "#0F172A"
          : "linear-gradient(135deg, #063A30 0%, #0D2926 48%, #0F172A 100%)",
        fontFamily: fonts.length > 0 ? "NotoSansKR, sans-serif" : "sans-serif",
        overflow: "hidden"
      }}
    >
      {/* Background: Real Place Photo OR Daejeon Skyline Fallback */}
      {photoDataUri ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoDataUri}
          alt=""
          width={1200}
          height={630}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "1200px",
            height: "630px",
            objectFit: "cover"
          }}
        />
      ) : (
        <svg
          width="1200"
          height="630"
          viewBox="0 0 1200 630"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            opacity: 0.24
          }}
        >
          {/* 보문산·계족산 능선 */}
          <path d="M0 440 Q220 320 460 410 T920 370 T1200 420 L1200 630 L0 630 Z" fill="#10B981" />
          {/* 엑스포다리 쌍아치 */}
          <path d="M120 450 Q290 220 460 450" stroke="#34D399" strokeWidth="12" fill="none" />
          <path d="M240 450 Q410 245 580 450" stroke="#6EE7B7" strokeWidth="8" fill="none" />
          {/* 한빛탑 실루엣 */}
          <rect x="960" y="160" width="24" height="270" rx="6" fill="#34D399" />
          <ellipse
            cx="972"
            cy="245"
            rx="82"
            ry="20"
            stroke="#6EE7B7"
            strokeWidth="10"
            fill="none"
          />
        </svg>
      )}

      {/* Editorial Dark Scrim for high legibility over any photo */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "1200px",
          height: "630px",
          display: "flex",
          background: photoDataUri
            ? "linear-gradient(180deg, rgba(15,23,42,0.38) 0%, rgba(15,23,42,0.16) 32%, rgba(15,23,42,0.84) 76%, rgba(15,23,42,0.96) 100%)"
            : "linear-gradient(180deg, rgba(6,40,34,0.18) 0%, rgba(15,23,42,0.55) 70%, rgba(15,23,42,0.88) 100%)"
        }}
      />

      {/* Top Emerald Accent Hairline */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "1200px",
          height: "8px",
          display: "flex",
          background: "linear-gradient(90deg, #00B48A 0%, #34D399 55%, #38BDF8 100%)"
        }}
      />

      {/* Foreground Content */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "46px 56px 44px 56px"
        }}
      >
        {/* Top Row: Brand + Region Pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%"
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              backgroundColor: "rgba(15, 23, 42, 0.68)",
              border: "1.5px solid rgba(255, 255, 255, 0.24)",
              borderRadius: "999px",
              padding: "11px 24px"
            }}
          >
            <div
              style={{
                width: "13px",
                height: "13px",
                borderRadius: "999px",
                backgroundColor: "#34D399",
                display: "flex"
              }}
            />
            <span
              style={{
                fontSize: "21px",
                fontWeight: 700,
                color: "#FFFFFF"
              }}
            >
              {payload.eyebrow}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "rgba(255, 255, 255, 0.94)",
              borderRadius: "999px",
              padding: "11px 24px",
              fontSize: "20px",
              fontWeight: 700,
              color: "#0F172A"
            }}
          >
            {payload.regionTag}
          </div>
        </div>

        {/* Bottom Hero: Title + Address + Badges + Domain */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
            width: "100%"
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px"
            }}
          >
            <div
              style={{
                fontSize: "62px",
                fontWeight: 700,
                color: "#FFFFFF",
                lineHeight: 1.15,
                letterSpacing: "-0.02em",
                display: "flex"
              }}
            >
              {payload.title}
            </div>
            <div
              style={{
                fontSize: "25px",
                fontWeight: 500,
                color: "#CBD5E1",
                lineHeight: 1.35,
                display: "flex"
              }}
            >
              {payload.subtitle}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
              width: "100%",
              marginTop: "6px"
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
                maxWidth: "880px"
              }}
            >
              {payload.badges.map((badge) => (
                <div
                  key={badge}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    backgroundColor: "rgba(16, 185, 129, 0.24)",
                    border: "1.5px solid #34D399",
                    borderRadius: "14px",
                    padding: "10px 18px",
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "#ECFDF5"
                  }}
                >
                  <span>✓</span>
                  <span>{badge}</span>
                </div>
              ))}
            </div>

            <span
              style={{
                fontSize: "21px",
                fontWeight: 700,
                color: "#6EE7B7",
                display: "flex"
              }}
            >
              {payload.domainLabel}
            </span>
          </div>
        </div>
      </div>
    </div>,
    {
      ...OG_IMAGE_SIZE,
      ...(fonts && fonts.length > 0 ? { fonts } : {})
    }
  );
}

export async function renderDadaeyuOgImage(payload: OgCardPayload): Promise<Response> {
  const uniqueChars = collectUniqueOgChars(payload);
  const [fontBold, fontMedium, photoDataUri] = await Promise.all([
    loadGoogleSubsetFont(uniqueChars, 700),
    loadGoogleSubsetFont(uniqueChars, 500),
    loadPhotoDataUri(payload.imageUrl)
  ]);

  const fonts: NonNullable<ConstructorParameters<typeof ImageResponse>[1]>["fonts"] = [];
  if (fontBold) {
    fonts.push({
      name: "NotoSansKR",
      data: fontBold,
      style: "normal",
      weight: 700
    });
  }
  if (fontMedium) {
    fonts.push({
      name: "NotoSansKR",
      data: fontMedium,
      style: "normal",
      weight: 500
    });
  }

  if (photoDataUri) {
    try {
      const photoRes = buildOgImageResponse(payload, fonts, photoDataUri);
      const pngBuffer = await photoRes.arrayBuffer();
      return new Response(pngBuffer, {
        headers: {
          "Content-Type": OG_IMAGE_CONTENT_TYPE,
          "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400"
        }
      });
    } catch {
      // 외부 사진 인코딩을 Satori가 해석하지 못하면 대전 스카이라인 카드로 안전 폴백
    }
  }

  return buildOgImageResponse(payload, fonts, null);
}
