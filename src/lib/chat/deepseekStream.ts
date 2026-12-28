export type StreamedToolCall = { id: string; name: string; arguments: string };

type StreamChunk = {
  choices?: {
    delta?: {
      content?: string | null;
      tool_calls?: {
        index?: number;
        id?: string;
        function?: { name?: string; arguments?: string };
      }[];
    };
  }[];
};

/** DeepSeek SSE 응답을 끝까지 읽어 글과 도구 호출을 모은다. 글은 도착하는 대로 onContent로 알린다. */
export async function readDeepSeekStream(
  body: ReadableStream<Uint8Array>,
  onContent: (contentSoFar: string) => void
): Promise<{ content: string; toolCalls: StreamedToolCall[] }> {
  const reader = body
    .pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>)
    .getReader();
  const toolCalls: StreamedToolCall[] = [];
  let content = "";
  let buffer = "";

  const handleLine = (line: string) => {
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") return;
    const delta = (JSON.parse(data) as StreamChunk).choices?.[0]?.delta;
    for (const part of delta?.tool_calls ?? []) {
      const index = part.index ?? 0;
      const call = (toolCalls[index] ??= { id: "", name: "", arguments: "" });
      if (part.id) call.id = part.id;
      if (part.function?.name) call.name = part.function.name;
      if (part.function?.arguments) call.arguments += part.function.arguments;
    }
    if (delta?.content) {
      content += delta.content;
      if (!toolCalls.length) onContent(content);
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach((line) => handleLine(line.trim()));
  }
  handleLine(buffer.trim());

  return { content, toolCalls: toolCalls.filter((call) => call?.name) };
}
