"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { haptic } from "@/lib/haptics";

const THRESHOLD = 72;
const MAX_PULL = 120;

/**
 * 당겨서 새로고침(모바일 터치 전용). 페이지 맨 위에서 아래로 당기면 표시가 나타나고,
 * 임계값을 넘겨 놓으면 onRefresh 를 실행한다. 마우스·키보드 사용자는 기존 새로고침 버튼을 쓴다.
 * 스크롤 중간이거나 가로 제스처면 개입하지 않는다.
 */
export function PullToRefresh({
  onRefresh,
  children,
  disabled = false
}: {
  onRefresh: () => Promise<unknown> | void;
  children: ReactNode;
  disabled?: boolean;
}) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const armedRef = useRef(false);
  const pullRef = useRef(0);
  const onRefreshRef = useRef(onRefresh);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (disabled) return;
    const onStart = (e: TouchEvent) => {
      if (window.scrollY > 0 || e.touches.length !== 1) return;
      startRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      armedRef.current = false;
    };
    const onMove = (e: TouchEvent) => {
      const start = startRef.current;
      if (!start) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) {
        if (pullRef.current) {
          pullRef.current = 0;
          setPull(0);
        }
        return;
      }
      // 저항감: 당길수록 덜 움직인다.
      const next = Math.min(MAX_PULL, dy * 0.5);
      pullRef.current = next;
      setPull(next);
      if (next >= THRESHOLD && !armedRef.current) {
        armedRef.current = true;
        haptic("tap");
      } else if (next < THRESHOLD) {
        armedRef.current = false;
      }
    };
    const onEnd = async () => {
      const shouldRefresh = startRef.current && pullRef.current >= THRESHOLD;
      startRef.current = null;
      pullRef.current = 0;
      setPull(0);
      if (!shouldRefresh) return;
      setRefreshing(true);
      try {
        await onRefreshRef.current();
        haptic("success");
      } finally {
        setRefreshing(false);
      }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [disabled]);

  const visible = pull > 4 || refreshing;
  const progress = Math.min(1, pull / THRESHOLD);

  return (
    <>
      <div
        aria-hidden={!refreshing}
        className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center"
        style={{
          opacity: visible ? 1 : 0,
          transform: `translateY(${refreshing ? 12 : pull * 0.6 - 24}px)`,
          transition: pull ? "none" : "transform 200ms ease, opacity 200ms ease"
        }}
      >
        <span className="bg-elevated shadow-float text-accent flex h-10 w-10 items-center justify-center rounded-full">
          {refreshing ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowDown
              className="h-5 w-5"
              aria-hidden="true"
              style={{
                transform: `rotate(${progress >= 1 ? 180 : 0}deg)`,
                transition: "transform 150ms"
              }}
            />
          )}
        </span>
        {refreshing ? (
          <span className="sr-only" role="status">
            새로고침 중
          </span>
        ) : null}
      </div>
      {children}
    </>
  );
}
