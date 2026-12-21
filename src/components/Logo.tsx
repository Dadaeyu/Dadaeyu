import Image from "next/image";
import Link from "next/link";
import { cn } from "@/components/ui/utils";

/**
 * 다대유 브랜드 로고
 * - 마크: 다대유 원형 엠블럼(앱 아이콘과 같은 그림)
 * - 워드마크: "다대유" + 태그라인(넓은 화면에서만)
 */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 overflow-hidden rounded-full bg-white",
        className
      )}
      aria-hidden="true"
    >
      <Image
        src="/icons/pwa-192x192.png"
        alt=""
        fill
        sizes="40px"
        priority
        className="object-contain"
      />
    </span>
  );
}

export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      replace
      className="group focus-visible:ring-ring flex min-h-11 shrink-0 items-center gap-2 rounded-lg focus-visible:ring-2 focus-visible:outline-none"
      aria-label="다대유 - 대전 무장애 여행 홈"
    >
      <LogoMark />
      {!compact && (
        <span className="app-logo-word flex items-baseline gap-2">
          <span className="text-heading text-ink font-extrabold">다대유</span>
          <span className="text-caption text-stone hidden lg:inline">대전 무장애 여행</span>
        </span>
      )}
    </Link>
  );
}
