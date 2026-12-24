import { ImageResponse } from "next/og";
import { collectUniqueOgChars, type OgCardPayload } from "./ogCardData";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630
} as const;

export const OG_IMAGE_CONTENT_TYPE = "image/png";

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

export async function renderDadaeyuOgImage(payload: OgCardPayload) {
  const uniqueChars = collectUniqueOgChars(payload);
  const [fontBold, fontMedium] = await Promise.all([
    loadGoogleSubsetFont(uniqueChars, 700),
    loadGoogleSubsetFont(uniqueChars, 500)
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

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        background: "linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 52%, #E0F2FE 100%)",
        padding: "44px 52px",
        fontFamily: fonts.length > 0 ? "NotoSansKR, sans-serif" : "sans-serif"
      }}
    >
      {/* Main elevated card */}
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FFFFFF",
          borderRadius: "32px",
          border: "2px solid #A7F3D0",
          boxShadow: "0 24px 60px rgba(15, 23, 42, 0.10)",
          overflow: "hidden"
        }}
      >
        {/* Top emerald accent bar */}
        <div
          style={{
            width: "100%",
            height: "10px",
            display: "flex",
            background: "linear-gradient(90deg, #00B48A 0%, #059669 60%, #0EA5E9 100%)"
          }}
        />

        {/* Card Body */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "40px 48px 36px 48px"
          }}
        >
          {/* Header Row */}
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
                backgroundColor: "#ECFDF5",
                border: "1.5px solid #A7F3D0",
                borderRadius: "999px",
                padding: "10px 22px"
              }}
            >
              <div
                style={{
                  width: "14px",
                  height: "14px",
                  borderRadius: "999px",
                  backgroundColor: "#00B48A",
                  display: "flex"
                }}
              />
              <span
                style={{
                  fontSize: "22px",
                  fontWeight: 700,
                  color: "#065F46"
                }}
              >
                {payload.eyebrow}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                backgroundColor: "#F1F5F9",
                borderRadius: "999px",
                padding: "10px 22px",
                fontSize: "21px",
                fontWeight: 700,
                color: "#334155"
              }}
            >
              {payload.regionTag}
            </div>
          </div>

          {/* Title & Subtitle */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              marginTop: "12px"
            }}
          >
            <div
              style={{
                fontSize: "54px",
                fontWeight: 700,
                color: "#0F172A",
                lineHeight: 1.2,
                letterSpacing: "-0.02em",
                display: "flex"
              }}
            >
              {payload.title}
            </div>
            <div
              style={{
                fontSize: "26px",
                fontWeight: 500,
                color: "#475569",
                lineHeight: 1.4,
                display: "flex"
              }}
            >
              {payload.subtitle}
            </div>
          </div>

          {/* Verified Accessibility Badges */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "12px",
              marginTop: "8px"
            }}
          >
            {payload.badges.map((badge) => (
              <div
                key={badge}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  backgroundColor: "#ECFDF5",
                  border: "1.5px solid #6EE7B7",
                  borderRadius: "14px",
                  padding: "10px 18px",
                  fontSize: "21px",
                  fontWeight: 700,
                  color: "#047857"
                }}
              >
                <span>✓</span>
                <span>{badge}</span>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1.5px solid #E2E8F0",
              paddingTop: "20px",
              marginTop: "12px",
              width: "100%"
            }}
          >
            <span
              style={{
                fontSize: "20px",
                fontWeight: 500,
                color: "#64748B"
              }}
            >
              {payload.footerNote}
            </span>
            <span
              style={{
                fontSize: "20px",
                fontWeight: 700,
                color: "#059669"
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
      ...(fonts.length > 0 ? { fonts } : {})
    }
  );
}
