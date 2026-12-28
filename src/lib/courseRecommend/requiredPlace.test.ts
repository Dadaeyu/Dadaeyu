import assert from "node:assert/strict";
import test from "node:test";
import { ensureRequiredPlace } from "./requiredPlace.ts";

test("AI가 빠뜨린 필수 장소를 코스에 넣고, 이미 있으면 그대로 둔다", () => {
  assert.deepEqual(ensureRequiredPlace([1, 2, 3, 4], 9), [9, 1, 2, 3]);
  assert.deepEqual(ensureRequiredPlace([1, 2], 9), [9, 1, 2]);
  assert.deepEqual(ensureRequiredPlace([1, 9, 3], 9), [1, 9, 3]);
  assert.deepEqual(ensureRequiredPlace([1, 2], null), [1, 2]);
});
