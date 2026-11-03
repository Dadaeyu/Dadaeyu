import { ArrowUpRight, Building2, BusFront, Landmark, Utensils } from "lucide-react";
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

/**
 * layout="side": 데스크톱 홈 오른쪽 열(22rem)용 — 한 줄 목록.
 * layout="wide"(기본): 본문 폭 — lg 에서 2열.
 */
export function HomeOfficialGuide({ layout = "wide" }: { layout?: "wide" | "side" }) {
  const titleId =
    layout === "side" ? "home-official-guide-title-side" : "home-official-guide-title";
  return (
    <section className="surface-group min-w-0 p-5" aria-labelledby={titleId}>
      <h2 id={titleId} className="text-ink text-heading">
        대전 공식 여행 정보
      </h2>
      <p className="text-steel text-label mt-0.5 font-normal break-keep">
        운영 시간·교통 변동은 방문 전 공식 사이트에서 확인하세요.
      </p>

      <ul
        className={`divide-hairline-soft -mx-2 mt-3 grid divide-y ${
          layout === "wide" ? "lg:grid-cols-2 lg:gap-x-4 lg:divide-y-0" : ""
        }`}
      >
        {OFFICIAL_SOURCES.map((source) => (
          <li key={source.name} className="min-w-0">
            <OfficialSourceLink source={source} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function OfficialSourceLink({ source }: { source: OfficialSource }) {
  const Icon = source.icon;

  return (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer"
      title={source.detail}
      className="group pressable-row hover:bg-surface-soft focus-visible:ring-ring flex min-h-16 items-center gap-3.5 rounded-2xl px-2 py-2.5 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
    >
      <span className="bg-surface text-slate grid size-11 shrink-0 place-items-center rounded-full">
        <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="text-ink text-subheading block truncate">{source.name}</span>
        <span className="text-steel text-label block truncate">{source.purpose}</span>
      </span>

      <ArrowUpRight
        className="text-mute group-hover:text-ink h-5 w-5 shrink-0 transition-colors"
        aria-hidden="true"
      />
      <span className="sr-only">새 창에서 열기</span>
    </a>
  );
}
