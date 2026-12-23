import {
  Accessibility,
  Ambulance,
  Baby,
  Ban,
  BatteryCharging,
  BedDouble,
  Bell,
  Bike,
  Bookmark,
  Bus,
  CalendarDays,
  Camera,
  CarTaxiFront,
  CircleCheck,
  ClipboardList,
  Cloud,
  CloudRain,
  CloudSun,
  Coins,
  Compass,
  Construction,
  Dog,
  Droplet,
  Ear,
  Eye,
  Flame,
  Footprints,
  Hand,
  Handshake,
  Heart,
  Hospital,
  House,
  Info,
  Landmark,
  Lightbulb,
  Lock,
  Mail,
  Map,
  MapPin,
  Megaphone,
  MessageCircle,
  Milk,
  NotebookPen,
  PartyPopper,
  PersonStanding,
  Phone,
  Pill,
  Pin,
  Search,
  Settings,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Tent,
  Thermometer,
  Toilet,
  TreeDeciduous,
  Trees,
  TriangleAlert,
  Trophy,
  Umbrella,
  UtensilsCrossed,
  type LucideIcon
} from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * 의미 아이콘 — 바로가기·카테고리·빈 상태처럼 "대표" 자리에 쓰는 단색 선 아이콘.
 * 이모지·3D 그림 아이콘은 쓰지 않는다(제품 톤에 맞지 않음). 색은 이름별 의미 색 하나만.
 * 장식용이 기본(aria-hidden). 단독으로 의미를 가지면 label 을 넘긴다.
 */
const ICONS = {
  ambulance: [Ambulance, "text-red-600 dark:text-red-400"],
  "baby-bottle": [Milk, "text-gold-600 dark:text-gold-300"],
  baby: [Baby, "text-gold-600 dark:text-gold-300"],
  battery: [BatteryCharging, "text-accent"],
  bed: [BedDouble, "text-navy-600 dark:text-navy-300"],
  bell: [Bell, "text-gold-600 dark:text-gold-300"],
  bicycle: [Bike, "text-accent"],
  bookmark: [Bookmark, "text-navy-600 dark:text-navy-300"],
  bulb: [Lightbulb, "text-gold-600 dark:text-gold-300"],
  bus: [Bus, "text-navy-600 dark:text-navy-300"],
  calendar: [CalendarDays, "text-navy-600 dark:text-navy-300"],
  camera: [Camera, "text-steel"],
  camping: [Tent, "text-accent"],
  chat: [MessageCircle, "text-navy-600 dark:text-navy-300"],
  check: [CircleCheck, "text-accent"],
  clipboard: [ClipboardList, "text-steel"],
  cloud: [Cloud, "text-steel"],
  coin: [Coins, "text-gold-600 dark:text-gold-300"],
  compass: [Compass, "text-accent"],
  construction: [Construction, "text-gold-600 dark:text-gold-300"],
  droplet: [Droplet, "text-navy-600 dark:text-navy-300"],
  ear: [Ear, "text-navy-600 dark:text-navy-300"],
  elder: [PersonStanding, "text-steel"],
  envelope: [Mail, "text-navy-600 dark:text-navy-300"],
  eye: [Eye, "text-navy-600 dark:text-navy-300"],
  fire: [Flame, "text-red-600 dark:text-red-400"],
  food: [UtensilsCrossed, "text-gold-600 dark:text-gold-300"],
  footprints: [Footprints, "text-accent"],
  gear: [Settings, "text-steel"],
  "guide-dog": [Dog, "text-gold-600 dark:text-gold-300"],
  handshake: [Handshake, "text-accent"],
  heart: [Heart, "text-red-600 dark:text-red-400"],
  hospital: [Hospital, "text-red-600 dark:text-red-400"],
  house: [House, "text-steel"],
  info: [Info, "text-navy-600 dark:text-navy-300"],
  lock: [Lock, "text-steel"],
  map: [Map, "text-accent"],
  megaphone: [Megaphone, "text-red-600 dark:text-red-400"],
  memo: [NotebookPen, "text-navy-600 dark:text-navy-300"],
  minibus: [Bus, "text-gold-600 dark:text-gold-300"],
  "motor-wheelchair": [Accessibility, "text-navy-600 dark:text-navy-300"],
  museum: [Landmark, "text-navy-600 dark:text-navy-300"],
  "no-entry": [Ban, "text-red-600 dark:text-red-400"],
  park: [Trees, "text-accent"],
  party: [PartyPopper, "text-gold-600 dark:text-gold-300"],
  phone: [Phone, "text-accent"],
  pill: [Pill, "text-accent"],
  pin: [MapPin, "text-red-600 dark:text-red-400"],
  pushpin: [Pin, "text-red-600 dark:text-red-400"],
  rain: [CloudRain, "text-navy-600 dark:text-navy-300"],
  restroom: [Toilet, "text-navy-600 dark:text-navy-300"],
  search: [Search, "text-steel"],
  shopping: [ShoppingBag, "text-gold-600 dark:text-gold-300"],
  snow: [Snowflake, "text-navy-600 dark:text-navy-300"],
  sparkles: [Sparkles, "text-navy-600 dark:text-navy-300"],
  star: [Star, "text-gold-600 dark:text-gold-300"],
  "sun-cloud": [CloudSun, "text-gold-600 dark:text-gold-300"],
  sun: [Sun, "text-gold-600 dark:text-gold-300"],
  taxi: [CarTaxiFront, "text-gold-600 dark:text-gold-300"],
  thermometer: [Thermometer, "text-red-600 dark:text-red-400"],
  toilet: [Toilet, "text-navy-600 dark:text-navy-300"],
  "tour-bus": [Bus, "text-navy-600 dark:text-navy-300"],
  tree: [TreeDeciduous, "text-accent"],
  trophy: [Trophy, "text-gold-600 dark:text-gold-300"],
  umbrella: [Umbrella, "text-navy-600 dark:text-navy-300"],
  warning: [TriangleAlert, "text-gold-600 dark:text-gold-300"],
  wave: [Hand, "text-accent"],
  wheelchair: [Accessibility, "text-navy-600 dark:text-navy-300"]
} satisfies Record<string, readonly [LucideIcon, string]>;

export type SymbolIconName = keyof typeof ICONS;

export function SymbolIcon({
  name,
  size = 24,
  label,
  className,
  tone = "color"
}: {
  name: SymbolIconName;
  /** 아이콘이 차지하는 칸 크기(px). 선 아이콘은 칸의 80% 로 그린다. */
  size?: number;
  label?: string;
  className?: string;
  /** "color": 이름별 의미 색 / "inherit": 부모 글자색을 따른다(선택 칩 등) */
  tone?: "color" | "inherit";
}) {
  const [Icon, colorClass] = ICONS[name];
  const iconSize = Math.round(size * 0.8);
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "symbol-icon inline-flex shrink-0 items-center justify-center",
        tone === "color" && colorClass,
        className
      )}
      style={{ width: size, height: size }}
    >
      <Icon width={iconSize} height={iconSize} strokeWidth={2} />
    </span>
  );
}
