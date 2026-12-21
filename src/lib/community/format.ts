export function formatCommunityDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd}`;
}

export function formatCommunityDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
}

// 목록 행용 짧은 일시: 오늘이면 "13:23", 올해면 "08.11", 그 외엔 "2025.08.11".
// 정확한 일시는 상세 화면과 읽어주기(formatCommunityDateTimeForSpeech)가 맡는다.
export function formatCommunityListDate(
  iso: string | null | undefined,
  now: Date = new Date()
): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  if (d.getFullYear() !== now.getFullYear()) return `${d.getFullYear()}.${mm}.${dd}`;
  if (d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  return `${mm}.${dd}`;
}

// 탈퇴 회원은 DB에 "deleted_7bf986f6b749" 같은 자리표시 닉네임이 남는다 — 화면·음성에는 그대로 내보내지 않는다.
export function formatCommunityAuthorName(name: string | null | undefined): string {
  const trimmed = name?.trim() ?? "";
  if (/^deleted_/i.test(trimmed)) return "탈퇴한 사용자";
  return trimmed;
}

// 화면 읽어주기(TTS)용. "2026.08.11 13:23"처럼 마침표/콜론 표기는 브라우저 음성엔진이
// "이천이십육년년 팔월…", "13대 23"처럼 비율·소수점으로 잘못 읽는다. 그래서 숫자 사이에
// 기호가 없도록 "2026년 8월 11일 오후 1시 23분" 형태로 풀어 쓴다(정각이면 분은 생략).
export function formatCommunityTimeForSpeech(d: Date): string {
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const meridiem = hours < 12 ? "오전" : "오후";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return minutes === 0 ? `${meridiem} ${hour12}시` : `${meridiem} ${hour12}시 ${minutes}분`;
}

export function formatCommunityDateTimeForSpeech(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${formatCommunityTimeForSpeech(d)}`;
}

export function formatCommunityDateForSpeech(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 게시글/댓글 메타 정보를 읽어주기 문장으로 만든다. 빈 조각은 건너뛰어 ", ," 같은 끊김이 없게 한다.
export function buildCommunityMetaSpeech(parts: {
  title?: string | null;
  level?: string | null;
  author?: string | null;
  createdAt?: string | null;
  extra?: (string | null | undefined)[];
}): string {
  const when = formatCommunityDateTimeForSpeech(parts.createdAt);
  return [
    parts.title?.trim(),
    parts.level?.trim(),
    parts.author?.trim() ? `작성자 ${parts.author.trim()}` : "",
    when ? `${when} 작성` : "",
    ...(parts.extra ?? [])
  ]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(", ");
}

export function renderMultilineText(content: string) {
  return content.split(/\r?\n/).filter((line, i, arr) => line.length > 0 || i < arr.length - 1);
}

export function looksLikeHtml(content: string): boolean {
  return /<[a-z][\s\S]*>/i.test(content);
}

// isEmptyRichText 등 다른 export는 DOMPurify가 필요 없다. isomorphic-dompurify는
// 로드만 해도 서버에서 jsdom을 물고 들어와 무거우니(+환경에 따라 깨지기도 함),
// 실제로 HTML을 sanitize할 때만 지연 로드한다.
export function sanitizeCommunityHtml(html: string): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const DOMPurify = require("isomorphic-dompurify") as typeof import("isomorphic-dompurify");
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target", "rel", "class", "width", "height", "style", "data-width"]
  });
}

export function isEmptyRichText(html: string): boolean {
  // 이미지만 있는 본문도 유효한 리치 콘텐츠로 본다
  if (/<(img|video|iframe)\b/i.test(html)) return false;
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length === 0;
}

// 목록 행의 "n분 전" 표기(당근·카페 앱 관례). 1주가 지나면 formatCommunityListDate 의 날짜로 바꾼다.
export function formatCommunityRelativeTime(
  iso: string | null | undefined,
  now: Date = new Date()
): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (diffMin < 1) return "방금 전";
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}일 전`;
  return formatCommunityListDate(iso, now);
}

export type CommunityEventDday =
  | { state: "upcoming"; days: number; label: string; speech: string }
  | { state: "ongoing"; days: number; label: string; speech: string }
  | { state: "ended"; days: 0; label: string; speech: string }
  | { state: "none"; days: 0; label: ""; speech: "" };

function parseDotDate(value: string | undefined): number | null {
  const m = /(\d{4})\.(\d{2})\.(\d{2})/.exec(value ?? "");
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

// 이벤트 기간 문구("2026.05.01 ~ 2026.09.30")로 D-day 배지를 만든다.
// today 는 "YYYY-MM-DD"(한국 시간) — 기본값은 호출 측에서 getTodayKstDate() 로 넘긴다.
export function getCommunityEventDday(
  periodLabel: string | null | undefined,
  today: string
): CommunityEventDday {
  const [startPart, endPart] = (periodLabel ?? "").split("~").map((s) => s.trim());
  const start = parseDotDate(startPart);
  const end = parseDotDate(endPart);
  const t = parseDotDate(today.replace(/-/g, "."));
  if (t == null || (start == null && end == null)) {
    return { state: "none", days: 0, label: "", speech: "" };
  }
  const DAY = 86400000;
  if (start != null && t < start) {
    const days = Math.round((start - t) / DAY);
    return { state: "upcoming", days, label: `오픈 D-${days}`, speech: `${days}일 뒤 시작` };
  }
  if (end != null && t > end) {
    return { state: "ended", days: 0, label: "종료", speech: "종료된 이벤트" };
  }
  if (end == null) return { state: "ongoing", days: 0, label: "진행중", speech: "진행 중" };
  const days = Math.round((end - t) / DAY);
  return days === 0
    ? { state: "ongoing", days, label: "D-DAY", speech: "오늘 마감" }
    : { state: "ongoing", days, label: `D-${days}`, speech: `마감 ${days}일 전` };
}
