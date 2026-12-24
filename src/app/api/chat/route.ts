import { NextResponse } from "next/server";
import {
  CHAT_MAX_BODY_BYTES,
  CHAT_MAX_MESSAGE_LENGTH,
  getRequestBodySizeBytes,
  isAllowedChatOrigin,
  isChatBodySizeAllowed,
  isChatMessageLengthAllowed,
  resolveChatRateLimitPerMinute
} from "@/lib/chat/request-policy";
import { normalizeChatHistory, normalizeChatLocation } from "@/lib/chat/requestBody";
import { answerWithAgent } from "@/lib/chat/server/agent";
import { ChatIdentityError, resolveChatClientKey } from "@/lib/chat/server/request-identity";
import { ChatUsageError, reserveChatUsage } from "@/lib/chat/server/usage";
import { normalizeAccessibilityNeeds } from "@/lib/chat/discoveryLinks";
import type { ChatStreamEvent } from "@/lib/chat/types";
import { createFixedWindowRateLimiter } from "@/lib/server/fixed-window-rate-limit";
import { readBoundedRequestBody } from "@/lib/server/read-bounded-request-body";

export const maxDuration = 90;

const chatRateLimiter = createFixedWindowRateLimiter({
  maxRequests: resolveChatRateLimitPerMinute,
  maxTrackedClients: 1_000,
  windowMs: 60_000
});

const TOO_LONG_MESSAGE = "질문 내용이 너무 길어요. 조금 짧게 줄여서 다시 보내 주세요.";

export async function POST(request: Request) {
  if (
    !isAllowedChatOrigin({
      configuredOrigins: process.env.CHAT_ALLOWED_ORIGINS,
      origin: request.headers.get("origin"),
      requestOrigin: new URL(request.url).origin
    })
  ) {
    return jsonError("허용되지 않은 요청 출처예요.", 403);
  }
  if (!isChatBodySizeAllowed(getRequestBodySizeBytes(request.headers))) {
    return jsonError(TOO_LONG_MESSAGE, 413);
  }
  const bodyResult = await readBoundedRequestBody(request, CHAT_MAX_BODY_BYTES);
  if (!bodyResult.ok) return jsonError(TOO_LONG_MESSAGE, 413);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(bodyResult.text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonError("요청 형식을 읽지 못했어요. 다시 시도해 주세요.", 400);
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return jsonError("질문을 입력해 주세요.", 400);
  if (!isChatMessageLengthAllowed(message)) {
    return jsonError(`질문은 ${CHAT_MAX_MESSAGE_LENGTH}자 이내로 입력해 주세요.`, 400);
  }

  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    return jsonError("지금은 다유와 대화할 수 없어요. 잠시 뒤 다시 이용해 주세요.", 503);
  }

  try {
    const clientKey = await resolveChatClientKey(request);
    const rateLimit = chatRateLimiter.enforce(`chat:${clientKey}`);
    if (!rateLimit.allowed) {
      return jsonError(
        "요청이 잠시 많아요. 조금 뒤 다시 질문해 주세요.",
        429,
        Math.max(1, rateLimit.retryAfterSeconds)
      );
    }
    await reserveChatUsage(clientKey);
  } catch (error) {
    if (error instanceof ChatIdentityError || error instanceof ChatUsageError) {
      return jsonError(getGuardMessage(error.status), error.status);
    }
    console.error("[chat] 요청 준비 실패:", error);
    return jsonError("답변을 준비하는 중 문제가 생겼어요. 잠시 뒤 다시 질문해 주세요.", 500);
  }

  const encoder = new TextEncoder();
  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatStreamEvent) => {
        if (!abort.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        const response = await answerWithAgent({
          apiKey,
          message,
          history: normalizeChatHistory(body.history),
          profileNeeds: Array.isArray(body.accessibilityNeeds)
            ? normalizeAccessibilityNeeds(
                body.accessibilityNeeds.filter((need): need is string => typeof need === "string")
              )
            : [],
          location: normalizeChatLocation(body.location),
          signal: abort.signal,
          onStatus: (text) => send({ type: "status", text }),
          onText: (text) => send({ type: "text", text })
        });
        send({ type: "done", response });
      } catch (error) {
        if (!abort.signal.aborted) {
          console.error("[chat] 답변 생성 실패:", error);
          const timedOut = error instanceof Error && error.name === "TimeoutError";
          send({
            type: "error",
            error: timedOut
              ? "답변을 준비하는 데 시간이 오래 걸렸어요. 다시 시도해 주세요."
              : "답변을 만드는 중 문제가 생겼어요. 잠시 뒤 다시 질문해 주세요."
          });
        }
      } finally {
        if (!abort.signal.aborted) controller.close();
      }
    },
    cancel() {
      abort.abort();
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no"
    }
  });
}

function jsonError(message: string, status: number, retryAfterSeconds?: number) {
  return NextResponse.json(
    { error: message },
    {
      headers: retryAfterSeconds ? { "Retry-After": String(retryAfterSeconds) } : undefined,
      status
    }
  );
}

function getGuardMessage(status: number) {
  if (status === 429) return "오늘 다유와 나눌 수 있는 대화를 모두 썼어요. 내일 다시 이야기해요.";
  if (status === 402) return "이번 달 챗봇 사용량이 모두 찼어요. 나중에 다시 이용해 주세요.";
  return "지금은 다유와 대화할 수 없어요. 잠시 뒤 다시 이용해 주세요.";
}
