/**
 * 가벼운 진동 피드백 (Android Chrome·TWA 에서 동작, iOS Safari 는 무시됨).
 * 저장·완료·오류처럼 결과가 있는 순간에만 쓴다 — 모든 탭에 붙이지 않는다.
 * 사용자가 동작 줄이기(prefers-reduced-motion)를 켰으면 진동하지 않는다.
 */
export type HapticKind = "tap" | "success" | "warning" | "error";

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 8,
  success: [10, 40, 18],
  warning: [20, 60, 20],
  error: [30, 50, 30, 50, 30]
};

export function haptic(kind: HapticKind = "tap"): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (typeof navigator.vibrate !== "function") return;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // 일부 브라우저는 사용자 제스처 밖 호출을 막는다 — 진동은 부가 기능이라 조용히 무시.
  }
}
