import assert from "node:assert/strict";
import test from "node:test";
import {
  errorMessageOf,
  pickAttachableFiles,
  replaceAttachments,
  validateCommunityAttachment,
  type AttachmentReplacement
} from "./attachments.ts";

// 메모리 위의 첨부 테이블. failInsert/failDelete로 실패를 흉내 낸다.
function memoryTable(label: string, initial: string[], next: string[]) {
  let seq = 100;
  const rows = new Map<number, string>(initial.map((v, i) => [i + 1, v]));
  const flags = { failInsert: false, failDeleteOld: false };
  const oldIds = new Set(rows.keys());
  const table: AttachmentReplacement = {
    label,
    hasRows: next.length > 0,
    listIds: async () => ({ data: [...rows.keys()], error: null }),
    insert: async () => {
      if (flags.failInsert) return { data: [], error: { message: "insert failed" } };
      const ids = next.map((v) => {
        const id = ++seq;
        rows.set(id, v);
        return id;
      });
      return { data: ids, error: null };
    },
    deleteIds: async (ids) => {
      if (flags.failDeleteOld && ids.some((id) => oldIds.has(id))) {
        return { error: { message: "delete failed" } };
      }
      ids.forEach((id) => rows.delete(id));
      return { error: null };
    }
  };
  return { table, flags, values: () => [...rows.values()] };
}

test("성공하면 새 첨부만 남는다", async () => {
  const images = memoryTable("이미지", ["a", "b"], ["c"]);
  const result = await replaceAttachments([images.table]);
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(images.values(), ["c"]);
});

test("새 첨부 저장이 실패하면 기존 첨부는 그대로 남고 실패를 돌려준다 (QA #22)", async () => {
  const images = memoryTable("이미지", ["a", "b"], ["c"]);
  images.flags.failInsert = true;
  const result = await replaceAttachments([images.table]);
  assert.equal(result.ok, false);
  assert.equal(!result.ok && result.stage, "insert");
  assert.deepEqual(images.values(), ["a", "b"]);
});

test("두 번째 테이블 저장이 실패하면 첫 번째 테이블에 넣은 새 행도 되돌린다", async () => {
  const images = memoryTable("이미지", ["a"], ["c"]);
  const files = memoryTable("첨부 이미지", ["f1"], ["f2"]);
  files.flags.failInsert = true;
  const result = await replaceAttachments([images.table, files.table]);
  assert.equal(result.ok, false);
  assert.deepEqual(images.values(), ["a"]);
  assert.deepEqual(files.values(), ["f1"]);
});

test("기존 행 삭제가 실패하면 새 행을 지워 원래 상태로 되돌린다", async () => {
  const images = memoryTable("이미지", ["a"], ["c"]);
  images.flags.failDeleteOld = true;
  const result = await replaceAttachments([images.table]);
  assert.equal(!result.ok && result.stage, "delete");
  assert.deepEqual(images.values(), ["a"]);
});

test("새 첨부가 없으면 저장 없이 기존 첨부만 지운다", async () => {
  const images = memoryTable("이미지", ["a"], []);
  assert.deepEqual(await replaceAttachments([images.table]), { ok: true });
  assert.deepEqual(images.values(), []);
});

test("이미지 형식과 용량을 검사한다", () => {
  assert.equal(validateCommunityAttachment({ type: "image/png", size: 1024 }), null);
  assert.match(validateCommunityAttachment({ type: "application/pdf", size: 1 }) ?? "", /JPG, PNG/);
  assert.match(validateCommunityAttachment({ type: "image/svg+xml", size: 1 }) ?? "", /형식/);
  assert.match(
    validateCommunityAttachment({ type: "image/jpeg", size: 11 * 1024 * 1024 }) ?? "",
    /10MB/
  );
});

test("남은 개수와 형식에 맞는 파일만 고른다", () => {
  const files = [
    { type: "image/png", size: 1, name: "1.png" },
    { type: "text/plain", size: 1, name: "a.txt" },
    { type: "image/jpeg", size: 1, name: "2.jpg" }
  ];
  const picked = pickAttachableFiles(files, 1, 3);
  assert.deepEqual(
    picked.accepted.map((f) => f.name),
    ["1.png"]
  );
  assert.match(picked.error ?? "", /a\.txt/);
  assert.equal(pickAttachableFiles(files.slice(0, 1), 5, 5).error, null);
});

test("Supabase 에러 객체에서도 메시지를 꺼낸다", () => {
  assert.equal(errorMessageOf({ message: "duplicate key" }, "x"), "duplicate key");
  assert.equal(errorMessageOf(new Error("boom"), "x"), "boom");
  assert.equal(errorMessageOf(null, "x"), "x");
});
