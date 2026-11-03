"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Map, Route, Users, User, ShieldCheck } from "lucide-react";
import { useAccessibility } from "@/context/AccessibilityContext";
import { useOptionalAuth } from "@/context/AuthContext";
import { cn } from "@/components/ui/utils";

const navItems = [
  { path: "/", label: "홈", icon: Home },
  { path: "/map", label: "지도", icon: Map },
  { path: "/course", label: "코스", icon: Route },
  { path: "/community", label: "커뮤니티", icon: Users },
  { path: "/mypage", label: "마이페이지", icon: User }
];

const adminItem = { path: "/admin", label: "관리", icon: ShieldCheck };

function useIsActive() {
  const pathname = usePathname();
  return (path: string) =>
    path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(path + "/");
}

function desktopNavClass(active: boolean, variant: "default" | "admin" = "default") {
  if (!active) return "text-steel hover:text-ink hover:bg-surface font-medium";
  if (variant === "admin") return "bg-navy-50 text-navy-700 font-semibold";
  return "bg-accent-soft text-accent-soft-foreground font-semibold";
}

function mobileNavClass(active: boolean) {
  return cn(
    "mobile-nav-item flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 transition-colors active:bg-surface",
    active ? "text-accent-soft-foreground" : "text-steel hover:text-ink"
  );
}

export function DesktopNav() {
  const isActive = useIsActive();
  const auth = useOptionalAuth();
  const isAdmin = auth?.member?.role === "admin" && auth?.member?.status === "active";

  return (
    <nav
      className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 overflow-x-auto md:flex lg:gap-1"
      aria-label="주 메뉴"
    >
      {navItems.map(({ path, label, icon: Icon }) => {
        const active = isActive(path);
        return (
          <Link
            key={path}
            href={path}
            replace={path === "/"}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-h-10 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm whitespace-nowrap transition-colors lg:px-4",
              desktopNavClass(active)
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">{label}</span>
            <span className="sr-only lg:hidden">{label}</span>
          </Link>
        );
      })}
      {isAdmin && (
        <>
          <div className="bg-hairline mx-1 hidden h-6 w-px lg:block" aria-hidden="true" />
          <Link
            href={adminItem.path}
            aria-current={isActive(adminItem.path) ? "page" : undefined}
            className={cn(
              "relative flex min-h-10 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm whitespace-nowrap transition-colors lg:px-4",
              desktopNavClass(isActive(adminItem.path), "admin")
            )}
          >
            <adminItem.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">{adminItem.label}</span>
            <span className="sr-only lg:hidden">{adminItem.label}</span>
          </Link>
        </>
      )}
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
      className="border-hairline bg-background/95 fixed right-0 bottom-0 left-0 z-50 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      aria-label="주 메뉴"
    >
      <div className="mobile-nav-list flex min-h-14 items-stretch justify-around px-1 py-1">
        {allItems.map(({ path, label, icon: Icon }) => {
          const active = isActive(path);
          return (
            <Link
              key={path}
              href={path}
              replace={path === "/"}
              aria-current={active ? "page" : undefined}
              className={mobileNavClass(active)}
            >
              <Icon
                className="h-[22px] w-[22px] shrink-0"
                strokeWidth={active ? 2.4 : 1.8}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "max-w-full truncate text-[11px] leading-none",
                  active ? "font-bold" : "font-medium"
                )}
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
