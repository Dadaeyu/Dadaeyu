"use client";

import { useMemo } from "react";
import { useAuth } from "@/context/AuthContext";
import { resolveHomeNeedIds } from "@/features/home/homeData";

/** 로그인 사용자가 저장한 접근성 필요(HOME_NEED_OPTIONS id). 비로그인·미설정이면 빈 배열. */
export function useVisitNeeds(): string[] {
  const { preferences } = useAuth();
  const stored = preferences?.accessibility_needs;
  return useMemo(() => resolveHomeNeedIds(stored), [stored]);
}
