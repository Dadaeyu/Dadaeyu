"use client";

import { ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * 라우트가 바뀔 때 본문만 살짝 떠오르며 교차한다(헤더·하단 탭은 viewTransitionName 으로 고정).
 * 레이아웃은 내비게이션 사이에 유지되므로 pathname 을 key 로 줘 enter/exit 가 일어나게 한다.
 * 같은 화면 안의 쿼리 변경(검색어·탭)은 pathname 이 같아 애니메이션하지 않는다.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <ViewTransition key={pathname} enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
