import { ArrowUpRight, Building2, BusFront, Landmark, ShieldCheck, Utensils } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type OfficialSource = {
  name: string;
  purpose: string;
  detail: string;
  href: string;
  icon: LucideIcon;
};

const OFFICIAL_SOURCES: OfficialSource[] = [
  {
    name: "대전관광공사",
    purpose: "관광 소식과 시티투어",
    detail: "관광 사업과 여행 안내",
    href: "https://www.djto.kr/kor/index.do",
    icon: Landmark
  },
  {
    name: "대전광역시",
    purpose: "축제·문화·시정 소식",
    detail: "시 공식 공지와 생활 정보",
    href: "https://www.daejeon.go.kr/index.do",
    icon: Building2
  },
  {
    name: "대전의 맛",
    purpose: "대표 음식과 미식 여행",
    detail: "음식점과 향토 음식 안내",
    href: "https://www.daejeon.go.kr/fod/index.do",
    icon: Utensils
  },
  {
    name: "대전 교통정보",
    purpose: "도로와 버스·이동 안내",
    detail: "대중교통과 이동 전 확인",
    href: "https://www.daejeon.go.kr/drh/DrhContentsHtmlView.do?menuSeq=1497",
    icon: BusFront
  }
];

export function HomeOfficialGuide() {
  return (
    <section className="min-w-0" aria-labelledby="home-official-guide-title">
      <h2
        id="home-official-guide-title"
        className="text-ink flex items-center gap-1.5 text-base leading-6 font-semibold"
      >
        <ShieldCheck className="text-steel h-4 w-4" aria-hidden="true" />
        대전 공식 여행 정보
      </h2>
      <p className="text-stone mt-0.5 text-[13px] leading-5 break-keep">
        운영 시간·교통 변동은 방문 전 공식 사이트에서 확인하세요.
      </p>

      <div className="border-hairline divide-hairline mt-3 grid divide-y overflow-hidden rounded-2xl border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
        {OFFICIAL_SOURCES.map((source, index) => (
          <OfficialSourceLink key={source.name} source={source} index={index} />
        ))}
      </div>
    </section>
  );
}

const CARD_DIVIDER_CLASS = [
  "sm:border-r sm:border-b lg:border-b-0",
  "sm:border-b lg:border-r lg:border-b-0",
  "sm:border-r",
  ""
];

function OfficialSourceLink({ source, index }: { source: OfficialSource; index: number }) {
  const Icon = source.icon;

  return (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer"
      title={source.detail}
      className={`group focus-visible:ring-accent/40 border-hairline bg-background hover:bg-surface-soft active:bg-surface relative flex min-h-14 items-center gap-3 px-4 py-3 transition-colors focus-visible:z-10 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset ${CARD_DIVIDER_CLASS[index] ?? ""}`}
    >
      <span className="bg-surface text-steel grid size-9 shrink-0 place-items-center rounded-xl">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="text-ink block truncate text-sm leading-5 font-semibold">
          {source.name}
        </span>
        <span className="text-stone block truncate text-xs leading-4">{source.purpose}</span>
      </span>

      <ArrowUpRight
        className="text-stone group-hover:text-ink h-4 w-4 shrink-0 transition-colors"
        aria-hidden="true"
      />
      <span className="sr-only">새 창에서 열기</span>
    </a>
  );
}
