import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDeepSeekThinkingPayload,
  DEFAULT_DEEPSEEK_MODEL,
  DEEPSEEK_PRO_MODEL,
  normalizeDeepSeekModel,
  resolveDeepSeekChatModel,
  resolveDeepSeekClassifierModel,
  resolveDeepSeekCourseModel,
  resolveDeepSeekReasoningEffort
} from "./deepseek.ts";

test("DeepSeek 모델 기본값은 최신 공식 deepseek-flash를 사용한다", () => {
  assert.equal(DEFAULT_DEEPSEEK_MODEL, "deepseek-flash");
  assert.equal(normalizeDeepSeekModel(undefined), "deepseek-flash");
  assert.equal(normalizeDeepSeekModel(""), "deepseek-flash");
  assert.equal(resolveDeepSeekChatModel({}), "deepseek-flash");
});

test("레거시 DeepSeek 모델 별칭은 최신 공식 모델 ID로 정규화한다", () => {
  assert.equal(normalizeDeepSeekModel("deepseek-v4-flash"), "deepseek-flash");
  assert.equal(normalizeDeepSeekModel("deepseek-chat"), "deepseek-flash");
  assert.equal(normalizeDeepSeekModel("deepseek-reasoner"), DEEPSEEK_PRO_MODEL);
  assert.equal(normalizeDeepSeekModel("deepseek-v4-pro"), DEEPSEEK_PRO_MODEL);
  assert.equal(normalizeDeepSeekModel("unknown-model"), "deepseek-flash");
});

test("역할별 DeepSeek 모델 override를 지원한다", () => {
  const env = {
    DEEPSEEK_MODEL: "deepseek-flash",
    DEEPSEEK_CLASSIFIER_MODEL: "deepseek-v4-flash",
    DEEPSEEK_COURSE_MODEL: "deepseek-v4-pro"
  };

  assert.equal(resolveDeepSeekChatModel(env), "deepseek-flash");
  assert.equal(resolveDeepSeekClassifierModel(env), "deepseek-flash");
  assert.equal(resolveDeepSeekCourseModel(env), "deepseek-v4-pro");
});

test("thinking/reasoning_effort 페이로드를 올바르게 생성한다", () => {
  assert.deepEqual(buildDeepSeekThinkingPayload("none"), {
    thinking: { type: "disabled" }
  });
  assert.deepEqual(buildDeepSeekThinkingPayload("low"), {
    thinking: { type: "enabled" },
    reasoning_effort: "low"
  });
  assert.equal(resolveDeepSeekReasoningEffort("HIGH", "none"), "high");
  assert.equal(resolveDeepSeekReasoningEffort("invalid", "none"), "none");
});
