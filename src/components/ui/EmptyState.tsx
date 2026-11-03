import type { ReactNode } from "react";
import { cn } from "@/components/ui/utils";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import { Mascot } from "@/components/ui/Mascot";

/**
 * 공통 빈 상태 / 오류 상태.
 * - visual="mascot": 다유 캐릭터(첫 방문·로그인 유도·결과 없음처럼 감정이 필요한 자리)
 * - visual=<SymbolIconName>: 의미 아이콘(목록 비어 있음처럼 정보성 자리)
 * 행동 버튼은 action 으로 넘긴다(채운 버튼 1개 권장).
 */
export function EmptyState({
  visual = "mascot",
  title,
  description,
  action,
  tone = "default",
  compact = false,
  className,
  role
}: {
  visual?: "mascot" | SymbolIconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "error";
  compact?: boolean;
  className?: string;
  role?: "status" | "alert";
}) {
  return (
    <div
      role={role ?? (tone === "error" ? "alert" : undefined)}
      className={cn(
        "flex flex-col items-center text-center",
        compact ? "gap-2 px-4 py-6" : "gap-3 px-6 py-10",
        className
      )}
    >
      {visual === "mascot" ? (
        <Mascot size={compact ? 72 : 112} float />
      ) : (
        <span className="bg-surface flex items-center justify-center rounded-full p-3">
          <SymbolIcon name={visual} size={compact ? 36 : 48} />
        </span>
      )}
      <div className="space-y-1">
        <p className="text-ink text-subheading break-keep">{title}</p>
        {description ? (
          <p className="text-steel text-label font-normal break-keep">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
