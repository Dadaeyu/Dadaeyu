// 장소 "정보 제보"·"실시간 상황" 공용 로직 (저장소: tb_place_reports, supabase/schema-place-status-reports.sql).
//
// 시민이 올린 공사 중 / 시설 이용 불가 / 임시 휴무 제보는 장소 상세의 "실시간 상황"에 제보 시각과
// 함께 보이고, 유형별 유효 시간이 지나면 "오래된 제보"로 표시했다가 보관 기간이 지나면 숨긴다.
// "정보 오류" 제보는 운영자 검토용이라 공개 목록에 보이지 않는다.

export const PLACE_REPORT_TYPES = [
  "construction",
  "facility_unavailable",
  "temporary_closure",
  "info_error"
] as const;

export type PlaceReportType = (typeof PLACE_REPORT_TYPES)[number];

export const PLACE_REPORT_TYPE_LABELS: Record<PlaceReportType, string> = {
  construction: "공사 중",
  facility_unavailable: "시설 이용 불가",
  temporary_closure: "임시 휴무",
  info_error: "정보 오류"
};

/** 공개 "실시간 상황"에 보여주는 유형 */
export const LIVE_STATUS_TYPES: readonly PlaceReportType[] = [
  "construction",
  "facility_unavailable",
  "temporary_closure"
];

const HOUR = 60 * 60 * 1000;

/** 유형별로 "최근 제보"로 믿을 수 있는 시간. 지나면 오래된 제보로 표시한다. */
export const FRESH_WINDOW_MS: Record<PlaceReportType, number> = {
  temporary_closure: 24 * HOUR,
  facility_unavailable: 72 * HOUR,
  construction: 7 * 24 * HOUR,
  info_error: 7 * 24 * HOUR
};

/** 이 기간보다 오래된 제보는 목록에서 뺀다. */
export const REPORT_RETENTION_MS = 30 * 24 * HOUR;

export const REPORT_CONTENT_MAX = 300;
export const REPORT_COOLDOWN_MS = 10 * 60 * 1000;

export function isPlaceReportType(value: unknown): value is PlaceReportType {
  return typeof value === "string" && (PLACE_REPORT_TYPES as readonly string[]).includes(value);
}

export type ReportFreshness = "fresh" | "stale" | "expired";

export function classifyReportFreshness(
  type: PlaceReportType,
  createdAt: string,
  now: number
): ReportFreshness {
  const created = Date.parse(createdAt);
  if (!Number.isFinite(created)) return "expired";
  const age = now - created;
  if (age > REPORT_RETENTION_MS) return "expired";
  if (age > FRESH_WINDOW_MS[type]) return "stale";
  return "fresh";
}

/** "방금 전", "3시간 전", "2일 전" — 절대 시각과 함께 보여준다. */
export function formatReportAge(createdAt: string, now: number): string {
  const created = Date.parse(createdAt);
  if (!Number.isFinite(created)) return "시각 미확인";
  const minutes = Math.max(0, Math.floor((now - created) / 60000));
  if (minutes < 1) return "방금 전";
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
}

/** 한국 시간 기준 "11월 3일 14:05" */
export function formatReportTimestamp(createdAt: string): string {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return "시각 미확인";
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(created);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("month")}월 ${get("day")}일 ${get("hour")}:${get("minute")}`;
}

export type PlaceReportInput = {
  contentId: string;
  placeName: string;
  type: PlaceReportType;
  content: string;
};

export type PlaceReportValidation =
  { ok: true; value: PlaceReportInput } | { ok: false; error: string };

export function validatePlaceReportInput(body: unknown): PlaceReportValidation {
  if (!body || typeof body !== "object") return { ok: false, error: "잘못된 요청입니다." };
  const raw = body as Record<string, unknown>;
  const contentId = typeof raw.contentId === "string" ? raw.contentId.trim() : "";
  if (!/^\d{1,20}$/.test(contentId)) return { ok: false, error: "장소 정보가 올바르지 않습니다." };
  if (!isPlaceReportType(raw.type)) return { ok: false, error: "제보 유형을 선택해 주세요." };
  const placeName =
    typeof raw.placeName === "string" ? raw.placeName.trim().slice(0, 120) : "이름 미확인 장소";
  const content = typeof raw.content === "string" ? raw.content.replace(/\s+/g, " ").trim() : "";
  // 정보 오류는 무엇이 틀렸는지가 있어야 검토할 수 있다. 상황 제보는 유형만으로도 의미가 있다.
  if (raw.type === "info_error" && content.length < 5) {
    return { ok: false, error: "어떤 정보가 다른지 5자 이상 적어 주세요." };
  }
  if (content.length > REPORT_CONTENT_MAX) {
    return { ok: false, error: `내용은 ${REPORT_CONTENT_MAX}자 이내로 적어 주세요.` };
  }
  return {
    ok: true,
    value: { contentId, placeName: placeName || "이름 미확인 장소", type: raw.type, content }
  };
}

/**
 * tb_place_reports.content 에 저장할 문장. 유형 라벨과 장소 ID 를 앞에 붙여, 관리자 신고 화면·
 * 마이페이지 "제보 이력"처럼 content 만 보여주는 곳에서도 무엇에 대한 제보인지 알 수 있게 한다.
 * (마이그레이션 전 DB 에서는 이 표식으로 장소별 제보를 다시 찾는다.)
 */
export function buildStoredReportContent(input: PlaceReportInput): string {
  const body = input.content || "상세 설명 없음";
  return `[${PLACE_REPORT_TYPE_LABELS[input.type]}] ${body} ${placeMarker(input.contentId)}`;
}

export function placeMarker(contentId: string): string {
  return `(장소 ID ${contentId})`;
}

/** 저장된 content 에서 표식을 걷어내 사용자에게 보여줄 본문만 남긴다. */
export function stripStoredReportContent(content: string): string {
  return content
    .replace(/^\[[^\]]{1,20}\]\s*/u, "")
    .replace(/\s*\(장소 ID \d+\)\s*$/u, "")
    .trim();
}

/** 마이그레이션 전 DB 의 content 앞 표식에서 유형을 되찾는다. */
export function inferReportTypeFromContent(content: string): PlaceReportType | null {
  const label = content.match(/^\[([^\]]{1,20})\]/u)?.[1];
  if (!label) return null;
  const found = PLACE_REPORT_TYPES.find((type) => PLACE_REPORT_TYPE_LABELS[type] === label);
  return found ?? null;
}

export type PublicPlaceReport = {
  id: number;
  type: PlaceReportType;
  content: string;
  createdAt: string;
  reviewStatus: "pending" | "reviewing" | "approved";
  freshness: Exclude<ReportFreshness, "expired">;
};

type StoredReportRow = {
  id: number;
  report_type?: string | null;
  content: string;
  status: string;
  created_at: string;
};

/** DB 행 → 공개 목록. 반려·보관 기간 지난 것·정보 오류는 빼고 최신순으로. 작성자 정보는 넣지 않는다. */
export function toPublicPlaceReports(rows: StoredReportRow[], now: number): PublicPlaceReport[] {
  const result: PublicPlaceReport[] = [];
  for (const row of rows) {
    if (row.status === "rejected") continue;
    const type = isPlaceReportType(row.report_type)
      ? row.report_type
      : inferReportTypeFromContent(row.content);
    if (!type || !LIVE_STATUS_TYPES.includes(type)) continue;
    const freshness = classifyReportFreshness(type, row.created_at, now);
    if (freshness === "expired") continue;
    result.push({
      id: row.id,
      type,
      content: stripStoredReportContent(row.content),
      createdAt: row.created_at,
      reviewStatus:
        row.status === "approved"
          ? "approved"
          : row.status === "reviewing"
            ? "reviewing"
            : "pending",
      freshness
    });
  }
  return result.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
