import { cn } from "./utils";

/**
 * 스위치 모양 표시(시각 전용). 실제 상태는 감싸는 <button aria-pressed> / role="switch" 가 전달한다.
 * on = accent, off = stone(배경 대비 3:1 이상), 손잡이는 테마와 무관하게 흰색.
 */
export function SwitchTrack({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200",
        checked ? "bg-accent" : "bg-stone",
        className
      )}
    >
      <span
        className={cn(
          "bg-fixed-white absolute left-1 size-5 rounded-full shadow-sm transition-transform duration-200",
          checked ? "translate-x-5" : "translate-x-0"
        )}
      />
    </span>
  );
}
