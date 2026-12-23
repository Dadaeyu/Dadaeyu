import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./BottomSheet.tsx", import.meta.url), "utf8");

test("BottomSheet 드래그 핸들은 닫기 버튼 등 내부 인터랙션 요소의 포인터를 가로채지 않는다", () => {
  assert.match(source, /closest\(\s*"button, a, input, select, textarea, \[role='button'\]"\s*\)/u);
  assert.match(source, /onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}\s+onClick=\{onClose\}/u);
});
