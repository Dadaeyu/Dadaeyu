import assert from "node:assert/strict";
import test from "node:test";
import { readDeepSeekStream } from "./deepseekStream.ts";

function streamOf(chunks: unknown[], size: number) {
  const bytes = new TextEncoder().encode(
    chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n"
  );
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size));
      controller.close();
    }
  });
}

const delta = (value: unknown) => ({ choices: [{ delta: value }] });

test("한글과 줄이 중간에 끊겨 도착해도 글을 온전히 모은다", async () => {
  const seen: string[] = [];
  const result = await readDeepSeekStream(
    streamOf([delta({ content: "한밭" }), delta({ content: "수목원" })], 5),
    (text) => seen.push(text)
  );
  assert.equal(result.content, "한밭수목원");
  assert.deepEqual(seen, ["한밭", "한밭수목원"]);
});

test("나뉘어 온 도구 호출 인자를 번호별로 이어 붙인다", async () => {
  const call = (index: number, rest: object) => delta({ tool_calls: [{ index, ...rest }] });
  const { toolCalls } = await readDeepSeekStream(
    streamOf(
      [
        call(0, { id: "a", function: { name: "get_places", arguments: '{"na' } }),
        call(1, { id: "b", function: { name: "get_weather", arguments: "{}" } }),
        call(0, { function: { arguments: 'mes":[]}' } })
      ],
      7
    ),
    () => {}
  );
  assert.deepEqual(toolCalls, [
    { id: "a", name: "get_places", arguments: '{"names":[]}' },
    { id: "b", name: "get_weather", arguments: "{}" }
  ]);
});
