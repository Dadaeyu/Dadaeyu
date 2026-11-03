import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

// 버튼 시스템: 모든 버튼은 필(rounded-full), 높이 44px 기본(주 CTA 는 size="lg" 48px).
// default/accent = 앱 단일 주 행동 녹색(globals.css --accent), neutral = 블랙 필(보조 강조),
// onDark = 다크밴드용 화이트 필. 한 화면에 default/accent 는 하나만.
const accentClasses =
  "bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap break-keep rounded-full text-sm font-semibold transition-[color,background-color,border-color,transform,opacity] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        // 주 행동 — 앱 전체 단일 녹색 토큰
        default: accentClasses,
        accent: accentClasses,
        // 블랙 필 — 녹색과 경쟁하지 않는 보조 강조가 필요할 때
        neutral: "bg-primary text-primary-foreground hover:bg-charcoal active:bg-charcoal",
        // 다크 밴드 위 화이트 필
        onDark: "bg-white text-primary hover:bg-white/90",
        // brand-error — 다크모드 CSS --destructive 는 배경에 묻혀 고정 레드 사용
        destructive: "bg-red-600 text-white hover:bg-red-700 active:bg-red-700",
        // 아웃라인 필
        outline: "border border-hairline bg-background text-ink hover:bg-surface",
        secondary: "border border-hairline bg-background text-ink hover:bg-surface",
        // 사각 고스트 (보조/3차 내비)
        ghost: "rounded-xl text-ink hover:bg-surface",
        link: "text-ink underline-offset-4 hover:underline active:scale-100"
      },
      size: {
        default: "h-11 px-5 has-[>svg]:px-4",
        sm: "h-10 px-4 has-[>svg]:px-3",
        lg: "h-12 px-6 text-base has-[>svg]:px-5",
        icon: "size-10",
        iconSm: "size-8"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
