export const DEEPSEEK_CHAT_URL = "https://api.deepseek.com/chat/completions";

/**
 * DeepSeek 공식 최신 기본 모델 (`DeepSeek-V4.1-Flash-1214` 서빙).
 * non-thinking / thinking 모드를 모두 지원하며, Prompt Caching 시 입력 비용을 크게 줄인다.
 */
export const DEFAULT_DEEPSEEK_MODEL = "deepseek-flash";

export const DEEPSEEK_PRO_MODEL = "deepseek-v4-pro";

const LEGACY_MODEL_ALIASES: Record<string, string> = {
  "deepseek-v4-flash": DEFAULT_DEEPSEEK_MODEL,
  "deepseek-chat": DEFAULT_DEEPSEEK_MODEL,
  "deepseek-reasoner": DEEPSEEK_PRO_MODEL
};

export const SUPPORTED_DEEPSEEK_MODELS = new Set<string>([
  DEFAULT_DEEPSEEK_MODEL,
  DEEPSEEK_PRO_MODEL
]);

export type DeepSeekReasoningEffort = "none" | "low" | "high" | "max";

const VALID_REASONING_EFFORTS = new Set<DeepSeekReasoningEffort>(["none", "low", "high", "max"]);

export function normalizeDeepSeekModel(rawModel?: string | null): string {
  const trimmed = rawModel?.trim();
  if (!trimmed) return DEFAULT_DEEPSEEK_MODEL;

  const mapped = LEGACY_MODEL_ALIASES[trimmed] ?? trimmed;
  return SUPPORTED_DEEPSEEK_MODELS.has(mapped) ? mapped : DEFAULT_DEEPSEEK_MODEL;
}

export type DeepSeekEnv = Record<string, string | undefined>;

export function resolveDeepSeekChatModel(env: DeepSeekEnv = process.env): string {
  return normalizeDeepSeekModel(env.DEEPSEEK_MODEL);
}

export function resolveDeepSeekClassifierModel(env: DeepSeekEnv = process.env): string {
  return normalizeDeepSeekModel(env.DEEPSEEK_CLASSIFIER_MODEL || DEFAULT_DEEPSEEK_MODEL);
}

export function resolveDeepSeekCourseModel(env: DeepSeekEnv = process.env): string {
  return normalizeDeepSeekModel(env.DEEPSEEK_COURSE_MODEL || env.DEEPSEEK_MODEL);
}

export function resolveDeepSeekReasoningEffort(
  rawEffort?: string | null,
  fallback: DeepSeekReasoningEffort = "none"
): DeepSeekReasoningEffort {
  const trimmed = rawEffort?.trim().toLowerCase() as DeepSeekReasoningEffort | undefined;
  if (trimmed && VALID_REASONING_EFFORTS.has(trimmed)) {
    return trimmed;
  }
  return fallback;
}

/**
 * DeepSeek V4.1 Flash / V4 Pro의 thinking 제어 필드를 생성한다.
 * - `none`: thinking 비활성화(초저지연 JSON 분류, 일반 챗봇 응답에 적합)
 * - `low` / `high` / `max`: thinking 활성화 + reasoning_effort 지정
 */
export function buildDeepSeekThinkingPayload(effort: DeepSeekReasoningEffort): {
  thinking: { type: "enabled" | "disabled" };
  reasoning_effort?: Exclude<DeepSeekReasoningEffort, "none">;
} {
  if (effort === "none") {
    return { thinking: { type: "disabled" } };
  }
  return {
    thinking: { type: "enabled" },
    reasoning_effort: effort
  };
}
