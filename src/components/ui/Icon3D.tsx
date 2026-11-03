import Image from "next/image";
import { cn } from "@/components/ui/utils";

/**
 * 3D 컬러 아이콘 (Microsoft Fluent UI Emoji 3D, MIT — public/icons3d/LICENSE.txt).
 * 바로가기·카테고리·빈 상태처럼 "앱의 얼굴"이 되는 자리에만 쓴다. 작은 UI 조작 아이콘은 lucide 를 쓴다.
 * 장식용이라 기본은 alt="" (옆 텍스트가 의미를 전달). 단독으로 의미를 가지면 label 을 넘긴다.
 */
export const ICON_3D_NAMES = [
  "ambulance",
  "baby-bottle",
  "baby",
  "bed",
  "bell",
  "bicycle",
  "bookmark",
  "bulb",
  "bus",
  "calendar",
  "camera",
  "camping",
  "chat",
  "check",
  "clipboard",
  "cloud",
  "coin",
  "compass",
  "construction",
  "droplet",
  "ear",
  "elder",
  "envelope",
  "eye",
  "fire",
  "food",
  "footprints",
  "gear",
  "guide-dog",
  "handshake",
  "heart",
  "hospital",
  "house",
  "info",
  "lock",
  "map",
  "megaphone",
  "memo",
  "minibus",
  "motor-wheelchair",
  "museum",
  "no-entry",
  "park",
  "party",
  "phone",
  "pill",
  "pin",
  "pushpin",
  "rain",
  "restroom",
  "search",
  "shopping",
  "snow",
  "sparkles",
  "star",
  "sun-cloud",
  "sun",
  "taxi",
  "thermometer",
  "toilet",
  "tour-bus",
  "tree",
  "trophy",
  "umbrella",
  "warning",
  "wave",
  "wheelchair"
] as const;

export type Icon3DName = (typeof ICON_3D_NAMES)[number];

export function Icon3D({
  name,
  size = 32,
  label,
  className,
  priority = false
}: {
  name: Icon3DName;
  /** 화면 표시 크기(px). 원본은 160px 이라 80px 까지 선명하다. */
  size?: number;
  label?: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={`/icons3d/${name}.png`}
      width={size}
      height={size}
      alt={label ?? ""}
      // 이미 작게 줄인 정적 PNG 라 최적화 서버를 거치지 않고 바로 받는다(개발 서버 부하 시 지연 방지).
      unoptimized
      aria-hidden={label ? undefined : true}
      priority={priority}
      draggable={false}
      className={cn("pointer-events-none shrink-0 select-none", className)}
      style={{ width: size, height: size }}
    />
  );
}
