// 게시글 첨부(이미지) 정책과 저장 순서 로직. 서버 라우트와 글쓰기 화면이 함께 쓰고,
// DB 클라이언트에 의존하지 않는 순수 로직이라 node:test로 바로 검증한다.

export const COMMUNITY_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp"
] as const;

export const COMMUNITY_ATTACHMENT_ACCEPT = COMMUNITY_ATTACHMENT_MIME_TYPES.join(",");
export const COMMUNITY_ATTACHMENT_FORMAT_LABEL = "JPG, PNG, GIF, WEBP";
export const COMMUNITY_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const COMMUNITY_ATTACHMENT_MAX_SIZE_LABEL = "10MB";

/** 업로드 전 검사. 통과하면 null, 아니면 사용자에게 보여줄 메시지를 돌려준다. */
export function validateCommunityAttachment(file: {
  type: string;
  size: number;
  name?: string;
}): string | null {
  const type = (file.type || "").toLowerCase();
  if (!(COMMUNITY_ATTACHMENT_MIME_TYPES as readonly string[]).includes(type)) {
    const name = file.name ? `"${file.name}"은(는) ` : "";
    return `${name}첨부할 수 없는 형식입니다. ${COMMUNITY_ATTACHMENT_FORMAT_LABEL} 이미지만 올릴 수 있습니다.`;
  }
  if (file.size > COMMUNITY_ATTACHMENT_MAX_BYTES) {
    const name = file.name ? `"${file.name}"은(는) ` : "";
    return `${name}${COMMUNITY_ATTACHMENT_MAX_SIZE_LABEL}를 넘어 올릴 수 없습니다.`;
  }
  return null;
}

/**
 * 선택한 파일 중 올릴 수 있는 것만 고른다. 형식/용량이 맞지 않거나 남은 개수를 넘는 파일은
 * 빼고, 그 이유를 한 문장으로 돌려준다(여러 이유면 첫 번째 것).
 */
export function pickAttachableFiles<F extends { type: string; size: number; name?: string }>(
  files: F[],
  remaining: number,
  maxAttachments: number
): { accepted: F[]; error: string | null } {
  let error: string | null = null;
  const valid: F[] = [];
  for (const file of files) {
    const problem = validateCommunityAttachment(file);
    if (problem) {
      error ??= problem;
      continue;
    }
    valid.push(file);
  }
  const accepted = valid.slice(0, Math.max(0, remaining));
  if (accepted.length < valid.length) {
    error ??= `첨부는 최대 ${maxAttachments}개까지 가능합니다.`;
  }
  return { accepted, error };
}

type DbResult<T> = { data: T; error: unknown };

/**
 * 첨부 테이블 하나에 대한 교체 작업. 실제 Supabase 호출은 라우트에서 클로저로 넣는다.
 * - listIds: 지금 저장된 행의 id 목록
 * - insert: 새 행을 넣고 생성된 id 목록을 돌려준다(넣을 행이 없으면 호출되지 않는다)
 * - deleteIds: 주어진 id 행만 지운다
 */
export type AttachmentReplacement = {
  label: string;
  hasRows: boolean;
  listIds: () => Promise<DbResult<number[]>>;
  insert: () => Promise<DbResult<number[]>>;
  deleteIds: (ids: number[]) => Promise<{ error: unknown }>;
};

export type AttachmentReplaceResult =
  { ok: true } | { ok: false; stage: "list" | "insert" | "delete"; label: string; error: unknown };

/**
 * 첨부를 "새로 넣기 → 성공하면 예전 것 지우기" 순서로 교체한다.
 * 예전처럼 먼저 지우고 다시 넣으면, 다시 넣기가 실패하는 순간 원래 첨부가 사라진다.
 * - 새 행 저장이 하나라도 실패하면 이번에 넣은 새 행만 지우고 실패를 돌려준다 → 원래 첨부 유지.
 * - 예전 행 삭제가 실패하면 그 테이블의 새 행을 지워 원래 상태로 되돌리고 실패를 돌려준다.
 */
export async function replaceAttachments(
  tables: AttachmentReplacement[]
): Promise<AttachmentReplaceResult> {
  const oldIds: number[][] = [];
  for (const table of tables) {
    const { data, error } = await table.listIds();
    if (error) return { ok: false, stage: "list", label: table.label, error };
    oldIds.push(data ?? []);
  }

  const newIds: number[][] = tables.map(() => []);
  for (let i = 0; i < tables.length; i++) {
    const table = tables[i];
    if (!table.hasRows) continue;
    const { data, error } = await table.insert();
    if (error) {
      for (let j = 0; j < i; j++) {
        if (newIds[j].length > 0) await tables[j].deleteIds(newIds[j]);
      }
      return { ok: false, stage: "insert", label: table.label, error };
    }
    newIds[i] = data ?? [];
  }

  for (let i = 0; i < tables.length; i++) {
    if (oldIds[i].length === 0) continue;
    const { error } = await tables[i].deleteIds(oldIds[i]);
    if (error) {
      if (newIds[i].length > 0) await tables[i].deleteIds(newIds[i]);
      return { ok: false, stage: "delete", label: tables[i].label, error };
    }
  }

  return { ok: true };
}

/** Supabase(PostgrestError)는 Error 인스턴스가 아니라 message만 가진 객체라 따로 꺼낸다. */
export function errorMessageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}
