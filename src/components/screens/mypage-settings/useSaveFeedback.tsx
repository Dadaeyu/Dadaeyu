"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2 } from "lucide-react";
import { haptic } from "@/lib/haptics";

const TOAST_MS = 2200;

/**
 * 설정 저장 피드백 — 앱 공통 토스트(하단 가운데 짙은 알약, 상세 패널 공유 토스트와 같은 모양)
 * + 진동. 성공하면 토스트와 haptic("success"), 오류가 생기면 haptic("error").
 * 오류 문구 자체는 각 섹션이 입력칸 근처에 그대로 보여준다(근거 인접).
 */
export function useSaveFeedback({
  success,
  error,
  clearSuccess
}: {
  success: string | null;
  error: string | null;
  clearSuccess: () => void;
}) {
  useEffect(() => {
    if (!success) return;
    haptic("success");
    const timer = window.setTimeout(clearSuccess, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [success, clearSuccess]);

  useEffect(() => {
    if (error) haptic("error");
  }, [error]);

  if (!success || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="status"
      className="text-label shadow-float animate-rise fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] left-1/2 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-gray-900 px-4 py-3 font-semibold whitespace-nowrap text-white md:bottom-10"
    >
      <CheckCircle2 className="text-brand-300 h-5 w-5 shrink-0" aria-hidden="true" />
      {success}
    </div>,
    document.body
  );
}
