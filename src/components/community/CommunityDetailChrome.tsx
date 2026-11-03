"use client";

import { ChevronLeft } from "lucide-react";

// 상세 화면 공통 상단 바 — 캔버스 위 뒤로(‹) + 오른쪽 행동 버튼들.
export function DetailTopBar({
  onBack,
  backLabel = "목록",
  title,
  children
}: {
  onBack: () => void;
  backLabel?: string;
  /** 뒤로 버튼 옆 작은 화면 이름(예: 공지사항) */
  title?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="-mx-2 flex min-h-12 items-center gap-1">
      <button
        type="button"
        onClick={onBack}
        aria-label={backLabel}
        className="text-ink hover:bg-elevated focus-visible:ring-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <ChevronLeft className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
      </button>
      {title ? (
        <span className="text-ink text-subheading min-w-0 truncate" aria-hidden="true">
          {title}
        </span>
      ) : null}
      {children ? <div className="ml-auto flex shrink-0 items-center">{children}</div> : null}
    </div>
  );
}

const AVATAR_TONES = [
  "bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200",
  "bg-navy-50 text-navy-700 dark:bg-navy-900/60 dark:text-navy-200",
  "bg-gold-50 text-gold-700 dark:bg-gold-900/50 dark:text-gold-200",
  "bg-red-50 text-red-700 dark:bg-red-900/50 dark:text-red-200"
] as const;

// 프로필 사진이 없는 커뮤니티용 이니셜 아바타. 이름마다 톤이 고정돼 같은 사람을 알아보기 쉽다.
export function CommunityAvatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const tone = AVATAR_TONES[hash % AVATAR_TONES.length];
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${tone} ${
        size === "md" ? "text-subheading h-10 w-10" : "text-label h-8 w-8"
      }`}
    >
      {name.trim().slice(0, 1) || "?"}
    </span>
  );
}
