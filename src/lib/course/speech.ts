// 코스 카드의 화면 읽기(다대유 음성 읽어주기·스크린리더) 문구.
// 카드 안에는 별점 "0.0"과 즐겨찾기 수 "1"이 나란히 붙어 있어, 텍스트를 그대로 이어 읽으면
// "0.01"처럼 하나의 숫자로 들린다. 카드 링크에 완결된 문장을 aria-label 로 직접 달아 이를 막는다.

export interface CourseCardSpeechInput {
  title: string;
  /** 후기 평균 별점. 0 이하·없음은 "후기 없음"으로 읽는다. */
  rating?: number | null;
  likeCount?: number | null;
  author?: string | null;
  authorRole?: "admin" | "user" | null;
  isPrivate?: boolean;
  isAiRecommended?: boolean;
  summary?: string | null;
  hashtags?: string[];
  startDate?: string | null;
  endDate?: string | null;
  dayCount?: number | null;
  placeCount?: number | null;
  registDate?: string | null;
  updateDate?: string | null;
}

function ymd(value?: string | null): string | null {
  const v = value?.trim().slice(0, 10);
  return v && /^\d{4}-\d{2}-\d{2}$/u.test(v) ? v : null;
}

/** "2026-11-03" → "2026년 11월 3일" (TTS가 숫자를 빼기/소수점으로 읽지 않게) */
export function spokenDate(value?: string | null): string | null {
  const v = ymd(value?.replaceAll(".", "-"));
  if (!v) return null;
  const [y, m, d] = v.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

export function spokenRating(rating?: number | null): string {
  if (typeof rating !== "number" || !Number.isFinite(rating) || rating <= 0)
    return "후기 별점 없음";
  return `별점 ${rating.toFixed(1)}점`;
}

export function buildCourseCardSpokenLabel(input: CourseCardSpeechInput): string {
  const parts: string[] = [];
  const title = input.title.trim() || "제목 없는 코스";
  parts.push(input.isAiRecommended ? `AI 추천 코스 ${title}` : `코스 ${title}`);
  if (input.isPrivate != null) parts.push(input.isPrivate ? "비공개" : "공개");
  if (!input.isAiRecommended) {
    parts.push(spokenRating(input.rating));
    parts.push(`즐겨찾기 ${Math.max(0, Math.trunc(input.likeCount ?? 0))}개`);
  }
  if (input.author?.trim()) {
    const role =
      input.authorRole === "admin" ? "관리자" : input.authorRole === "user" ? "유저" : "";
    parts.push(`등록자 ${input.author.trim()}${role ? ` ${role}` : ""}`);
  }
  if (input.summary?.trim()) parts.push(input.summary.trim());
  const tags = (input.hashtags ?? []).map((t) => t.trim()).filter(Boolean);
  if (tags.length > 0) parts.push(`해시태그 ${tags.join(", ")}`);

  const from = spokenDate(input.startDate);
  const to = spokenDate(input.endDate);
  if (from && to) parts.push(from === to ? `날짜 ${from}` : `날짜 ${from}부터 ${to}까지`);
  else if (from || to) parts.push(`날짜 ${from ?? to}`);
  if (input.dayCount && input.dayCount > 0) parts.push(`${input.dayCount}일 일정`);
  if (input.placeCount != null) parts.push(`장소 ${Math.max(0, input.placeCount)}곳`);

  const regist = spokenDate(input.registDate);
  if (regist) parts.push(`등록일 ${regist}`);
  const updated = spokenDate(input.updateDate);
  if (updated) parts.push(`수정일 ${updated}`);
  return parts.join(", ");
}
