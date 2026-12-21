// 회원 표시 이름 공용 도우미 (순수 함수).
// 탈퇴 회원은 DB에 "deleted_7bf986f6b749" 같은 자리표시 닉네임이 남는다 — 화면·음성에는 내보내지 않는다.

export const WITHDRAWN_MEMBER_LABEL = "탈퇴한 사용자";

export function isWithdrawnMemberName(name: string | null | undefined): boolean {
  return /^deleted_/i.test(name?.trim() ?? "");
}

/** 작성자·회원 이름을 화면 표시용으로 바꾼다. 비어 있으면 fallback(기본 "알 수 없음"). */
export function formatMemberName(name: string | null | undefined, fallback = "알 수 없음"): string {
  const trimmed = name?.trim() ?? "";
  if (!trimmed) return fallback;
  if (isWithdrawnMemberName(trimmed)) return WITHDRAWN_MEMBER_LABEL;
  return trimmed;
}
