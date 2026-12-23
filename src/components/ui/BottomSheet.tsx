"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * 앱형 바텀시트(모바일) / 가운데 모달(데스크톱 md+).
 * - 손잡이·헤더를 아래로 끌면 따라 내려오고, 충분히 끌거나 빠르게 튕기면 닫힌다.
 * - 배경 탭·Esc·닫기 버튼으로 닫힌다. 열릴 때 시트로 포커스를 옮기고 닫히면 원래 자리로 돌려준다.
 * - 열려 있는 동안 body 스크롤을 잠근다.
 * - prefers-reduced-motion 이면 슬라이드 없이 바로 나타난다(globals.css 의 sheet-* 키프레임).
 */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  hideTitle = false,
  className,
  maxHeight = "92dvh"
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** 하단 고정 행동 바(safe-area 포함). */
  footer?: ReactNode;
  /** 제목을 화면에서 숨기고 접근성 이름으로만 쓴다. */
  hideTitle?: boolean;
  className?: string;
  maxHeight?: string;
}) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const dragStartRef = useRef<{ y: number; t: number } | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => sheetRef.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      restoreFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (
      (e.target as HTMLElement | null)?.closest(
        "button, a, input, select, textarea, [role='button']"
      )
    ) {
      return;
    }
    dragStartRef.current = { y: e.clientY, t: performance.now() };
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const start = dragStartRef.current;
    if (!start) return;
    // 위로는 고무줄처럼 조금만, 아래로는 손가락을 그대로 따라온다.
    const delta = e.clientY - start.y;
    setDragY(delta < 0 ? delta * 0.2 : delta);
  }, []);

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      const start = dragStartRef.current;
      dragStartRef.current = null;
      setDragging(false);
      if (!start) return;
      const delta = e.clientY - start.y;
      const velocity = delta / Math.max(1, performance.now() - start.t); // px/ms
      const height = sheetRef.current?.offsetHeight ?? 400;
      if (delta > height * 0.3 || velocity > 0.6) {
        onClose();
      }
      setDragY(0);
    },
    [onClose]
  );

  // 서버 렌더에선 document 가 없다. 시트는 사용자 동작으로만 열리므로 첫 렌더에 열린 채로 올 일이 없다.
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center md:items-center md:p-6">
      <button
        type="button"
        aria-label="닫기"
        tabIndex={-1}
        onClick={onClose}
        className="animate-sheet-backdrop absolute inset-0 cursor-default bg-black/45"
      />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "bg-elevated shadow-sheet animate-sheet-in relative flex w-full flex-col overflow-hidden rounded-t-3xl outline-none md:max-w-lg md:rounded-3xl",
          className
        )}
        style={{
          maxHeight,
          transform: dragY ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? "none" : "transform 220ms cubic-bezier(0.2, 0, 0, 1)"
        }}
      >
        <div
          className="shrink-0 touch-none select-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="flex justify-center pt-2.5 pb-1 md:hidden" aria-hidden="true">
            <span className="bg-hairline h-[5px] w-9 rounded-full" />
          </div>
          <div
            className={cn(
              "flex items-start gap-3 px-5 pb-2",
              hideTitle ? "justify-end pt-1" : "pt-2 md:pt-5"
            )}
          >
            <div className={cn("min-w-0 flex-1", hideTitle && "sr-only")}>
              <h2 id={titleId} className="text-ink text-heading break-keep">
                {title}
              </h2>
              {description ? (
                <p className="text-steel text-label mt-0.5 font-normal break-keep">{description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onClose}
              aria-label={`${title} 닫기`}
              className="pressable bg-surface text-steel hover:text-ink focus-visible:ring-ring -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
            >
              <X className="h-[18px] w-[18px]" strokeWidth={2.25} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">
          {children}
        </div>

        {footer ? (
          <div className="border-hairline-soft shrink-0 border-t px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
