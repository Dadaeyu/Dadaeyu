import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";

// v2 카드 = surface-group(흰 표면 + radius 20, 테두리·그림자 없음). 회색 캔버스 위에 쌓는다.
// 고대비 모드에서는 globals.css 가 surface-group 에 테두리를 그린다.
// asChild 로 <Link>/<button> 을 감싸 인터랙티브 카드로 쓴다.
const cardVariants = cva("surface-group", {
  variants: {
    variant: {
      default: "",
      // 눌림 피드백이 있는 클릭형 카드
      interactive: "pressable hover:bg-elevated-pressed/60",
      // 흰 화면 위에서 경계가 필요할 때만
      outlined: "border border-hairline",
      // 옅은 surface 패널 (보더 없음)
      feature: "bg-surface",
      // 보더 없는 플랫 표면
      flat: ""
    },
    padding: {
      none: "",
      sm: "p-3",
      md: "p-4",
      lg: "p-6"
    }
  },
  defaultVariants: {
    variant: "default",
    padding: "md"
  }
});

function Card({
  className,
  variant,
  padding,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof cardVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "div";

  return (
    <Comp
      data-slot="card"
      className={cn(cardVariants({ variant, padding }), className)}
      {...props}
    />
  );
}

export { Card, cardVariants };
