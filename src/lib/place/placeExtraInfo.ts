import { normalizePublicWebUrl } from "../../features/home/server/homePlaceMapper.ts";

// 장소 상세의 "요금·할인·부가정보" 묶음. tb_place_detail_normalized 한 행에서 화면에 필요한
// 값만 골라 정리한다. 값이 없으면 null — 화면은 "정보 미확인" + 공식 홈페이지 안내로 대신한다.

export type PlaceExtraInfo = {
  /** 이용요금 원문 */
  fee: string | null;
  /** 장애인·경로·국가유공자 등 감면/할인 안내 (discountinfo 또는 요금 문구 중 감면 관련 줄) */
  discount: string | null;
  /** discount 를 어디서 찾았는지 — 화면에서 근거를 밝히는 데 쓴다 */
  discountSource: "discountinfo" | "usefee" | null;
  parking: string | null;
  parkingFee: string | null;
  babyCarriage: string | null;
  spendTime: string | null;
  homepage: string | null;
  reservationUrl: string | null;
  /** 관광공사 원자료 수정 시각 (YYYYMMDDhhmmss 등) — "자료 기준" 표기용 */
  sourceModifiedAt: string | null;
};

// 대상(장애인·경로 등)이나 감면을 뜻하는 말이 있는 줄만 — "무료" 단독(전체 무료)은 할인 정보가 아니다.
const DISCOUNT_KEYWORDS =
  /장애|경로|국가유공|유공자|보훈|감면|할인|면제|우대|65세|노인|어르신|복지/u;

function decodeEntities(value: string) {
  return value
    .replace(/&nbsp;/giu, " ")
    .replace(/&amp;/giu, "&")
    .replace(/&quot;/giu, '"')
    .replace(/&#0*39;/giu, "'")
    .replace(/&lt;/giu, "<")
    .replace(/&gt;/giu, ">");
}

/** <br> 는 줄바꿈으로 살리고 나머지 태그·중복 공백은 걷어낸다. */
export function cleanMultilineText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const lines = decodeEntities(value)
    .split(/<br\s*\/?\s*>|\n/giu)
    .map((line) =>
      line
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ")
        .trim()
    )
    .filter(Boolean);
  return lines.length ? lines.join("\n") : null;
}

/**
 * 할인 정보: discountinfo 가 있으면 그대로, 없으면 이용요금 문구 중 감면·무료 관련 줄만 뽑는다.
 * (관광공사 데이터는 "장애인 무료" 같은 감면 정보를 요금 칸에 함께 적는 경우가 많다.)
 */
export function extractDiscountInfo(
  discountInfo: unknown,
  fee: unknown
): { discount: string | null; source: PlaceExtraInfo["discountSource"] } {
  const explicit = cleanMultilineText(discountInfo);
  if (explicit) return { discount: explicit, source: "discountinfo" };
  const feeText = cleanMultilineText(fee);
  if (!feeText) return { discount: null, source: null };
  const lines = feeText
    .split("\n")
    // "3,000원" 같은 금액 쉼표는 자르지 않도록 쉼표+공백·슬래시·연속 공백에서만 나눈다.
    .flatMap((line) => line.split(/\/|,\s+|\s{2,}/u))
    .map((part) => part.trim())
    .filter((part) => part && DISCOUNT_KEYWORDS.test(part));
  if (!lines.length) return { discount: null, source: null };
  return { discount: [...new Set(lines)].join("\n"), source: "usefee" };
}

function pickText(row: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = cleanMultilineText(row[key]);
    if (value) return value;
  }
  return null;
}

function formatBabyCarriage(value: unknown): string | null {
  if (value === true) return "대여 가능";
  if (value === false) return null;
  const text = cleanMultilineText(value);
  if (!text) return null;
  if (/^(y|yes|true|가능|있음)$/iu.test(text)) return "대여 가능";
  if (/^(n|no|false|불가|없음)$/iu.test(text)) return "대여 불가";
  return text;
}

export function buildPlaceExtraInfo(
  row: Record<string, unknown> | null | undefined
): PlaceExtraInfo {
  const source = row ?? {};
  const fee = pickText(source, "usefee", "usefeeleports", "usetimefestival");
  const { discount, source: discountSource } = extractDiscountInfo(
    source.discountinfo ?? source.discountinfofestival ?? source.discountinfofood,
    fee
  );
  const homepage =
    normalizePublicWebUrl(source.homepage) ?? normalizePublicWebUrl(source.eventhomepage);
  const reservation =
    normalizePublicWebUrl(source.reservationurl) ??
    normalizePublicWebUrl(source.reservationlodging);
  return {
    fee,
    discount,
    discountSource,
    parking: pickText(source, "parking"),
    parkingFee: pickText(source, "parkingfee", "parkingfeeleports"),
    babyCarriage: formatBabyCarriage(source.chkbabycarriage),
    spendTime: pickText(source, "spendtime"),
    homepage,
    reservationUrl: reservation && reservation !== homepage ? reservation : null,
    sourceModifiedAt: typeof source.modifiedtime === "string" ? source.modifiedtime : null
  };
}

/** "20240512093000" 또는 ISO 문자열 → "2024.05.12". 알 수 없으면 null. */
export function formatSourceDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const compactMatch = value.match(/^(\d{4})(\d{2})(\d{2})/u);
  if (compactMatch) return `${compactMatch[1]}.${compactMatch[2]}.${compactMatch[3]}`;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}.${m}.${d}`;
}
