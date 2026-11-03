import Link from "next/link";

/**
 * 다대유 브랜드 로고
 * - 마크: 위치핀 + 하트 (장소 + 누구나·함께) — 앱 주 행동 녹색(accent) 면 위 흰 핀
 * - 워드마크: "다대유" + 태그라인(넓은 화면에서만)
 */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span
      className={`bg-accent relative inline-flex shrink-0 items-center justify-center rounded-[10px] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-[62%] w-[62%]" fill="none">
        <path
          d="M12 21.5s-6.6-5.6-6.6-10.8A6.6 6.6 0 0 1 12 4.1a6.6 6.6 0 0 1 6.6 6.6c0 5.2-6.6 10.8-6.6 10.8Z"
          fill="#ffffff"
        />
        <path
          d="M12 13.9c-1.9-1.4-3.1-2.3-3.1-3.7 0-.95.74-1.7 1.68-1.7.55 0 1.07.27 1.42.69.35-.42.87-.69 1.42-.69.94 0 1.68.75 1.68 1.7 0 1.4-1.2 2.3-3.1 3.7Z"
          fill="var(--accent)"
        />
      </svg>
    </span>
  );
}

export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      replace
      className="group flex min-h-11 shrink-0 items-center gap-2 rounded-lg"
      aria-label="다대유 - 대전 무장애 여행 홈"
    >
      <LogoMark />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-ink text-[19px] font-extrabold tracking-[-0.03em]">다대유</span>
          <span className="text-stone mt-0.5 hidden text-[10px] font-semibold tracking-tight sm:block">
            대전 무장애 여행
          </span>
        </span>
      )}
    </Link>
  );
}
