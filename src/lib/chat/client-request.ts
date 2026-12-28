import type { ChatResponse, ChatStreamEvent } from "./types";

export const CHAT_REQUEST_TIMEOUT_MESSAGE = "답변이 늦어지고 있어요. 다시 시도해 주세요.";
export const CHAT_REQUEST_NETWORK_ERROR_MESSAGE =
  "요청 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.";

type ApiErrorPayload = {
  error?: unknown;
  message?: unknown;
};

class ChatRequestApiError extends Error {}

export function requestChatJson<T>(url: string, init: RequestInit = {}, timeoutMs = 90_000) {
  return requestChat(url, init, timeoutMs, (response) => response.json() as Promise<T>);
}

/** 다유의 답변을 받는다. 글과 진행 상태는 도착하는 대로 onEvent로 알리고, 완성된 답변을 돌려준다. */
export function requestChatAnswer(
  init: RequestInit,
  timeoutMs: number,
  onEvent: (event: ChatStreamEvent) => void
): Promise<ChatResponse> {
  return requestChat("/api/chat", init, timeoutMs, (response) =>
    response.ok && response.body
      ? readAnswerStream(response.body, onEvent)
      : (response.json() as Promise<ChatResponse>)
  );
}

async function readAnswerStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: ChatStreamEvent) => void
): Promise<ChatResponse> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as ChatStreamEvent;
      if (event.type === "error") throw new ChatRequestApiError(event.error);
      if (event.type === "done") return event.response;
      onEvent(event);
    }
    if (done) throw new Error("answer stream ended early");
  }
}

async function requestChat<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  read: (response: Response) => Promise<T>
): Promise<T> {
  const parentSignal = init.signal;
  if (parentSignal?.aborted) throw normalizeAbortReason(parentSignal.reason);

  const controller = new AbortController();
  const timeoutError = new Error(CHAT_REQUEST_TIMEOUT_MESSAGE);
  let abortReason: Error | DOMException | null = null;
  let rejectAbort: (reason: Error | DOMException) => void = () => undefined;
  let settled = false;

  const abortPromise = new Promise<never>((_, reject) => {
    rejectAbort = reject;
  });
  const timeoutId = setTimeout(() => {
    if (settled) return;
    abortReason = timeoutError;
    controller.abort(timeoutError);
    rejectAbort(timeoutError);
  }, timeoutMs);

  const handleParentAbort = () => {
    if (settled) return;
    const reason = normalizeAbortReason(parentSignal?.reason);
    abortReason = reason;
    controller.abort(reason);
    rejectAbort(reason);
  };

  parentSignal?.addEventListener("abort", handleParentAbort, { once: true });

  try {
    const response = await raceDetached(
      fetch(url, { ...init, signal: controller.signal }),
      abortPromise
    );
    const payload = await raceDetached(read(response), abortPromise);

    if (!response.ok)
      throw new ChatRequestApiError(readApiErrorMessage(payload) ?? "chat request failed");

    return payload;
  } catch (error) {
    if (error === timeoutError) throw timeoutError;
    if (abortReason && error === abortReason) throw abortReason;
    if (isAbortError(error)) throw error;
    if (error instanceof ChatRequestApiError && error.message !== "chat request failed")
      throw error;
    throw new Error(CHAT_REQUEST_NETWORK_ERROR_MESSAGE);
  } finally {
    settled = true;
    clearTimeout(timeoutId);
    parentSignal?.removeEventListener("abort", handleParentAbort);
  }
}

async function raceDetached<T>(promise: Promise<T>, abortPromise: Promise<never>) {
  promise.catch(() => undefined);
  return Promise.race([promise, abortPromise]);
}

function readApiErrorMessage(payload: unknown) {
  if (!payload || typeof payload !== "object") return null;

  const { error, message } = payload as ApiErrorPayload;
  if (typeof error === "string" && error.trim()) return error.trim();
  if (typeof message === "string" && message.trim()) return message.trim();
  return null;
}

function normalizeAbortReason(reason: unknown) {
  if (reason instanceof Error) return reason;
  if (typeof reason === "string" && reason.trim()) return new Error(reason.trim());

  return new DOMException("The operation was aborted.", "AbortError");
}

function isAbortError(error: unknown) {
  return (
    error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError")
  );
}
