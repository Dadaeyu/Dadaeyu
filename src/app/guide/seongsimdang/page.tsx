import type { Metadata } from "next";
import Link from "next/link";
import { Compass, Info, MapPin } from "lucide-react";
import { SEONGSIMDANG_BRANCHES } from "@/lib/seongsimdangBranches";
import { getSiteUrl } from "@/lib/siteUrl";

export const metadata: Metadata = {
  title: "성심당 4지점(본점·DCC·롯데·대전역) 휠체어·유모차·주차·짐 보관 비교",
  description:
    "대전 성심당 본점, DCC점, 롯데백화점점, 대전역점의 휠체어·유모차 접근성, 주차 난이도, 대기 줄 차이, 대전역 짐 보관 팁을 한눈에 비교했습니다.",
  alternates: { canonical: `${getSiteUrl()}/guide/seongsimdang` },
  openGraph: {
    title: "성심당 4지점 휠체어·유모차·주차·짐 보관 비교 | 다대유",
    description:
      "휠체어·유모차 이용자와 자차 여행객에게 가장 편한 성심당 지점과 대전역 짐 보관 주의사항을 정리했습니다."
  }
};

export default function SeongsimdangGuidePage() {
  return (
    <article className="mx-auto max-w-4xl space-y-6 pb-12">
      <header className="surface-group space-y-3 p-5 sm:p-7">
        <p className="text-accent text-label font-bold">대전 무장애 여행 실전 가이드</p>
        <h1 className="text-ink text-title break-keep">
          성심당 4지점 휠체어·유모차·주차·짐 보관 비교
        </h1>
        <p className="text-steel text-body leading-relaxed break-keep">
          대전 여행에서 가장 많이 찾는 성심당은 지점마다 주차·통로 폭·대기 환경이 크게 다릅니다.
          휠체어·유모차·어르신과 함께 움직일 때 덜 고생하는 지점 선택 기준과 대전역 짐 보관
          주의사항을 정리했습니다.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/map?query=%EC%84%B1%EC%8B%AC%EB%8B%B9"
            className="pressable bg-accent text-accent-foreground hover:bg-accent-hover text-label inline-flex min-h-11 items-center gap-1.5 rounded-2xl px-4 font-bold"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            지도에서 성심당 지점 보기
          </Link>
          <Link
            href="/guide/chargers"
            className="pressable bg-surface text-ink hover:bg-elevated-pressed text-label inline-flex min-h-11 items-center rounded-2xl px-4 font-semibold"
          >
            주변 전동휠체어 충전기 보기
          </Link>
        </div>
      </header>

      <section aria-labelledby="branches-heading" className="space-y-3">
        <h2 id="branches-heading" className="text-ink text-heading">
          성심당 4개 지점 한눈에 비교
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {SEONGSIMDANG_BRANCHES.map((branch) => (
            <article key={branch.name} className="surface-group space-y-2.5 p-5">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  branch.highlight
                    ? "bg-accent-soft text-accent-soft-foreground"
                    : "bg-surface text-steel"
                }`}
              >
                {branch.badge}
              </span>
              <h3 className="text-ink text-subheading break-keep">{branch.name}</h3>
              <p className="text-steel text-caption flex items-start gap-1 break-keep">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{branch.address}</span>
              </p>
              <dl className="space-y-1.5 pt-1 text-xs">
                <div>
                  <dt className="text-ink font-semibold">휠체어 · 유모차</dt>
                  <dd className="text-steel mt-0.5 leading-relaxed break-keep">{branch.access}</dd>
                </div>
                <div>
                  <dt className="text-ink font-semibold">주차</dt>
                  <dd className="text-steel mt-0.5 leading-relaxed break-keep">{branch.parking}</dd>
                </div>
                <div>
                  <dt className="text-ink font-semibold">방문 팁</dt>
                  <dd className="text-steel mt-0.5 leading-relaxed break-keep">{branch.tip}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="luggage-heading" className="surface-group space-y-3 p-5 sm:p-6">
        <h2 id="luggage-heading" className="text-ink text-heading flex items-center gap-2">
          <Info className="text-accent h-5 w-5 shrink-0" aria-hidden="true" />
          대전역 짐 보관 · 빵 짐 실전 주의사항
        </h2>
        <ul className="text-slate text-label space-y-2 leading-relaxed break-keep">
          <li>
            <strong>1. 대전역 코인락커는 주말 오전에 만차가 빠릅니다</strong>: 캐리어 보관이
            필요하다면 대전역 도보권 <strong>대전 트래블라운지</strong>(무료 짐 보관)나 인근 사설 짐
            보관 서비스를 미리 확인해 두는 것이 안전합니다.
          </li>
          <li>
            <strong>2. 트래블라운지는 음식물(성심당 빵) 보관이 불가합니다</strong>: 빵을 먼저 사서
            맡기려다 헛걸음하는 경우가 많습니다. 빵 구매는 <strong>일정의 마지막 순서</strong>로
            넣는 것이 가장 편합니다.
          </li>
          <li>
            <strong>3. 휠체어·유모차와 함께라면 DCC점 또는 롯데백화점점이 가장 수월합니다</strong>:
            본점 주말 줄서기와 좁은 골목 진입 부담을 크게 줄일 수 있습니다.
          </li>
        </ul>
      </section>
    </article>
  );
}
