"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * 분 단위로 갱신되는 현재 시각. 서버 렌더와 첫 하이드레이션에서는 null 이라
 * 시간에 따라 달라지는 문구(인사·운영 중 여부)가 서버/클라이언트 불일치를 만들지 않는다.
 */
function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

function getMinuteSnapshot() {
  return Math.floor(Date.now() / 60_000);
}

function getServerSnapshot() {
  return null;
}

export function useHomeNow(): Date | null {
  const minute = useSyncExternalStore(subscribe, getMinuteSnapshot, getServerSnapshot);
  return useMemo(() => (minute === null ? null : new Date(minute * 60_000)), [minute]);
}

export function getHomeGreeting(now: Date | null) {
  if (!now) return "안녕하세요";
  const hour = now.getHours();
  if (hour >= 5 && hour < 11) return "좋은 아침이에요";
  if (hour >= 11 && hour < 17) return "좋은 오후예요";
  if (hour >= 17 && hour < 22) return "편안한 저녁이에요";
  return "늦은 시간이에요";
}
