// 코스 목록·상세 화면의 표시용 문자열 도우미 (순수 함수 — 테스트에서 직접 import).
import { formatMemberName } from "../displayName.ts";

/** 탈퇴 회원 닉네임('deleted_…')은 '탈퇴한 사용자'로 — 공용 formatMemberName 을 그대로 쓴다. */
export function formatCourseAuthorName(name?: string | null): string {
  return formatMemberName(name);
}

function dotDate(value?: string | null): string | null {
  const v = value?.trim().slice(0, 10);
  return v && /^\d{4}-\d{2}-\d{2}$/u.test(v) ? v.replaceAll("-", ".") : null;
}

/**
 * 여행 기간을 한 줄로 줄여 보여준다.
 * - 같은 날: "2026.08.10"
 * - 같은 해: "2026.08.10 – 08.12"
 * - 다른 해: "2026.12.30 – 2027.01.02"
 * - 한쪽만 있으면 그 날짜만, 둘 다 없으면 null.
 */
export function formatCourseDateRange(start?: string | null, end?: string | null): string | null {
  const s = dotDate(start);
  const e = dotDate(end);
  if (!s && !e) return null;
  if (!s || !e || s === e) return (s ?? e) as string;
  if (s.slice(0, 4) === e.slice(0, 4)) return `${s} – ${e.slice(5)}`;
  return `${s} – ${e}`;
}
