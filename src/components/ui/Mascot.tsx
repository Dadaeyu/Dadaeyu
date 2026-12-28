import Image from "next/image";
import { cn } from "@/components/ui/utils";

/**
 * 다대유 캐릭터 '다유' (휠체어를 탄 한빛탑 모자 캐릭터).
 * 빈 상태·온보딩·로그인 유도·오류처럼 사용자가 잠시 멈추는 순간에 브랜드 얼굴로 쓴다.
 * `float` 은 살짝 떠 있는 숨쉬기 모션(reduced-motion 이면 정지).
 */
export function Mascot({
  size = 120,
  float = false,
  className,
  label
}: {
  size?: number;
  float?: boolean;
  className?: string;
  /** 단독으로 의미를 가질 때만. 기본은 장식(alt=""). */
  label?: string;
}) {
  return (
    <Image
      src="/brand/daiyu-wave.webp"
      width={size}
      height={size}
      alt={label ?? ""}
      // 이미 작게 줄인 정적 이미지라 최적화 서버를 거치지 않고 바로 받는다(개발 서버 부하 시 지연 방지).
      unoptimized
      aria-hidden={label ? undefined : true}
      draggable={false}
      className={cn("pointer-events-none select-none", float && "animate-float", className)}
      style={{ width: size, height: size }}
    />
  );
}
