import { AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react";
import { cn } from "./utils";

export type AccessibilityBadgeStatus = "confirmed" | "restricted" | "unknown";

const STATUS_STYLE: Record<
  AccessibilityBadgeStatus,
  {
    badge: string;
    icon: typeof CheckCircle2;
    srPrefix: string;
  }
> = {
  confirmed: {
    badge: "border-brand-200 bg-brand-50 text-brand-800",
    icon: CheckCircle2,
    srPrefix: "확인됨"
  },
  restricted: {
    badge: "border-gold-200 bg-gold-50 text-gold-700",
    icon: AlertTriangle,
    srPrefix: "주의·제한"
  },
  unknown: {
    badge: "border-hairline bg-surface text-steel",
    icon: HelpCircle,
    srPrefix: "방문 전 확인"
  }
};

export function AccessibilityStatusBadge({
  status,
  label,
  size = "sm",
  className
}: {
  status: AccessibilityBadgeStatus;
  label: string;
  size?: "xs" | "sm";
  className?: string;
}) {
  const { badge, icon: Icon, srPrefix } = STATUS_STYLE[status];

  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full border font-semibold whitespace-nowrap",
        size === "xs" ? "px-2 py-0.5 text-[11px] leading-4" : "px-2.5 py-1 text-xs leading-4",
        badge,
        className
      )}
    >
      <Icon
        className={cn("shrink-0", size === "xs" ? "h-3 w-3" : "h-3.5 w-3.5")}
        aria-hidden="true"
      />
      <span className="sr-only">{srPrefix}: </span>
      <span className="truncate">{label}</span>
    </span>
  );
}
