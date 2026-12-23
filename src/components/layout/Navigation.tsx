"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Map, Route, UsersRound, User, ShieldCheck, type LucideIcon } from "lucide-react";
import { useAccessibility } from "@/context/AccessibilityContext";
import { useOptionalAuth } from "@/context/AuthContext";
import { cn } from "@/components/ui/utils";

type NavItem = {
  path: string;
  label: string;
  icon: LucideIcon;
  /**
   * 활성 탭은 토스처럼 채운(solid) 아이콘으로 바꾼다. lucide 는 선 아이콘이라
   * 아이콘별로 어떤 path 를 채우고 어떤 선을 바 색(elevated)으로 남길지 지정한다.
   */
  activeIconClass: string;
};

const navItems: NavItem[] = [
  { path: "/", label: "홈", icon: House, activeIconClass: "fill-current" },
  {
    path: "/map",
    label: "지도",
    icon: Map,
    activeIconClass: "fill-current [&>path:not(:first-child)]:stroke-elevated"
  },
  { path: "/course", label: "코스", icon: Route, activeIconClass: "[&>circle]:fill-current" },
  {
    path: "/community",
    label: "커뮤니티",
    icon: UsersRound,
    activeIconClass: "[&>circle]:fill-current [&>path:first-child]:fill-current"
  },
  { path: "/mypage", label: "마이", icon: User, activeIconClass: "fill-current" }
];

const adminItem: NavItem = {
  path: "/admin",
  label: "관리",
  icon: ShieldCheck,
  activeIconClass: "fill-current [&>path:not(:first-child)]:stroke-elevated"
};

/** 화면에 보이는 짧은 라벨과 다른 경우의 음성/스크린리더 이름 */
const NAV_ACCESSIBLE_NAMES: Record<string, string> = { "/mypage": "마이페이지" };

function useIsActive() {
  const pathname = usePathname();
  return (path: string) =>
    path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(path + "/");
}

function desktopNavClass(active: boolean, variant: "default" | "admin" = "default") {
  if (!active) return "text-steel hover:text-ink hover:bg-elevated/70 font-medium";
  if (variant === "admin") return "bg-navy-50 text-navy-700 font-semibold";
  return "bg-elevated text-ink font-semibold shadow-[0_1px_2px_rgb(0_0_0/0.05)]";
}

export function DesktopNav() {
  const isActive = useIsActive();
  const auth = useOptionalAuth();
  const isAdmin = auth?.member?.role === "admin" && auth?.member?.status === "active";

  const renderItem = (item: NavItem, variant: "default" | "admin" = "default") => {
    const { path, label, icon: Icon } = item;
    const active = isActive(path);
    const name = NAV_ACCESSIBLE_NAMES[path] ?? label;
    return (
      <Link
        key={path}
        href={path}
        replace={path === "/"}
        aria-current={active ? "page" : undefined}
        aria-label={name !== label ? name : undefined}
        className={cn(
          "focus-visible:ring-ring relative flex min-h-10 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-[length:min(0.875rem,15px)] leading-none whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none lg:px-3 xl:px-4",
          desktopNavClass(active, variant)
        )}
      >
        <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.25 : 2} aria-hidden="true" />
        <span className="hidden lg:inline">{name}</span>
        <span className="sr-only lg:hidden">{name}</span>
      </Link>
    );
  };

  return (
    <nav
      className="hidden min-w-0 flex-1 [scrollbar-width:none] items-center gap-0.5 overflow-x-auto md:flex lg:gap-1 [&::-webkit-scrollbar]:hidden"
      aria-label="주 메뉴"
    >
      <div className="mx-auto flex shrink-0 items-center gap-0.5 lg:gap-1">
        {navItems.map((item) => renderItem(item))}
        {isAdmin && (
          <>
            <div className="bg-hairline mx-1 hidden h-5 w-px lg:block" aria-hidden="true" />
            {renderItem(adminItem, "admin")}
          </>
        )}
      </div>
    </nav>
  );
}

export function MobileNav() {
  const isActive = useIsActive();
  const pathname = usePathname();
  const { easyMode } = useAccessibility();
  const auth = useOptionalAuth();
  const isAdmin = auth?.member?.role === "admin" && auth?.member?.status === "active";
  const allItems = isAdmin ? [...navItems, adminItem] : navItems;

  if (pathname === "/" && easyMode) return null;

  return (
    <nav
      className="bg-card/92 border-hairline-soft fixed right-0 bottom-0 left-0 z-50 rounded-t-2xl border-t pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_28px_-16px_rgba(25,31,40,0.18)] backdrop-blur-xl md:hidden"
      aria-label="주 메뉴"
      style={{ viewTransitionName: "app-tabbar" }}
    >
      <div className="mobile-nav-list mx-auto flex max-w-lg items-stretch justify-around px-2">
        {allItems.map(({ path, label, icon: Icon, activeIconClass }) => {
          const active = isActive(path);
          const name = NAV_ACCESSIBLE_NAMES[path];
          return (
            <Link
              key={path}
              href={path}
              replace={path === "/"}
              aria-current={active ? "page" : undefined}
              aria-label={name}
              className={cn(
                "mobile-nav-item pressable focus-visible:ring-ring flex min-h-[3.5rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 pt-1.5 pb-1.5 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
                active ? "text-ink" : "text-steel"
              )}
            >
              {/* 활성 표시: 아이콘 뒤 옅은 알약이 퍼지며 나타나고, 아이콘은 채워지며 살짝 튄다 */}
              <span className="relative flex h-7 w-12 items-center justify-center">
                <span
                  aria-hidden="true"
                  className={cn(
                    "bg-accent-soft absolute inset-0 rounded-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
                    active ? "scale-100 opacity-100" : "scale-50 opacity-0"
                  )}
                />
                <Icon
                  className={cn(
                    "relative h-6 w-6 shrink-0 transition-[fill,transform] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none",
                    active
                      ? cn("text-accent-soft-foreground scale-105", activeIconClass)
                      : "scale-100"
                  )}
                  strokeWidth={active ? 2.25 : 2}
                  aria-hidden="true"
                />
              </span>
              <span
                // 글자 확대 시에도 탭 라벨은 14px 에서 멈춘다(5칸에 "커뮤니티"가 잘리지 않게).
                // 전체 이름은 aria-label 로 그대로 읽힌다.
                className={cn(
                  "max-w-full truncate text-[length:min(0.75rem,14px)] leading-[1.4] font-medium",
                  active ? "font-bold" : ""
                )}
                aria-hidden={name ? true : undefined}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
