import type { Metadata } from "next";
import Link from "next/link";
import { BatteryCharging, Clock, Compass, MapPin, Phone } from "lucide-react";
import { DAEJEON_WHEELCHAIR_CHARGERS } from "@/lib/search/daejeonSafetyFacilities";
import { safeJsonLdStringify } from "@/lib/security/rateLimit";
import { getSiteUrl } from "@/lib/siteUrl";

export const metadata: Metadata = {
  title: "대전 전동휠체어 급속충전기 위치 · 주말·야간 이용 총정리",
  description:
    "대전 도시철도 1호선, 한밭수목원, 대전역, 복합터미널, 5개 구청 등 전동휠체어 급속충전기 18곳의 위치와 주말·야간 이용 가능 여부를 한눈에 정리했습니다.",
  alternates: { canonical: `${getSiteUrl()}/guide/chargers` },
  openGraph: {
    title: "대전 전동휠체어 급속충전기 위치 · 주말·야간 이용 총정리 | 다대유",
    description:
      "주말·야간에도 열려 있는 대전 전동휠체어 충전소와 평일 전용 관공서 충전소를 구분해 안내합니다."
  }
};

export default function DaejeonChargersGuidePage() {
  const weekendOpen = DAEJEON_WHEELCHAIR_CHARGERS.filter((c) => c.schedule.saturday !== null);
  const weekdayOnly = DAEJEON_WHEELCHAIR_CHARGERS.filter((c) => c.schedule.saturday === null);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "대전 전동휠체어 급속충전기 안내",
    numberOfItems: DAEJEON_WHEELCHAIR_CHARGERS.length,
    itemListElement: DAEJEON_WHEELCHAIR_CHARGERS.map((c, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: c.name,
      url: `${getSiteUrl()}/map?query=${encodeURIComponent(c.name)}`
    }))
  };

  return (
    <article className="mx-auto max-w-4xl space-y-6 pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(jsonLd) }}
      />

      <header className="surface-group space-y-3 p-5 sm:p-7">
        <p className="text-accent text-label flex items-center gap-1.5 font-bold">
          <BatteryCharging className="h-4 w-4" aria-hidden="true" />
          대전 무장애 이동 가이드
        </p>
        <h1 className="text-ink text-title break-keep">
          대전 전동휠체어 급속충전기 위치 · 주말·야간 이용 총정리
        </h1>
        <p className="text-steel text-body leading-relaxed break-keep">
          전동휠체어 충전기는 관공서 실내에 설치된 경우가 많아 평일 오후 6시 이후나 주말에는 문이
          닫혀 이용하지 못하는 일이 잦습니다. 대전 여행 중 바로 쓸 수 있도록{" "}
          <strong>주말·야간 개방 충전소</strong>와 <strong>평일 주간 전용 충전소</strong>를 나누어
          정리했습니다.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/map?emergency=charger"
            className="pressable bg-accent text-accent-foreground hover:bg-accent-hover text-label inline-flex min-h-11 items-center gap-1.5 rounded-2xl px-4 font-bold"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            지도에서 충전기 찾기
          </Link>
          <a
            href="tel:15881668"
            className="pressable bg-surface text-ink hover:bg-elevated-pressed text-label inline-flex min-h-11 items-center gap-1.5 rounded-2xl px-4 font-semibold"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            사랑나눔콜 1588-1668
          </a>
        </div>
      </header>

      <section aria-labelledby="weekend-chargers" className="space-y-3">
        <div>
          <h2 id="weekend-chargers" className="text-ink text-heading break-keep">
            주말에도 여는 곳에 있는 충전소 ({weekendOpen.length}곳)
          </h2>
          <p className="text-steel text-label mt-0.5 break-keep">
            대전 도시철도 1호선 대합실, 복합터미널(24시간), 주요 관광지에 있습니다. 관광지는
            휴관일과 명절에 닫을 수 있고 운영시간도 바뀔 수 있으니, 가기 전에 전화로 확인해 주세요.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {weekendOpen.map((c) => (
            <li key={c.id} className="surface-group flex flex-col justify-between gap-3 p-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="bg-accent-soft text-accent-soft-foreground rounded-full px-2 py-0.5 text-xs font-bold">
                    {c.needsCheck ? "휴관 여부 확인" : "주말 가능"}
                  </span>
                  {c.badges
                    .filter((b) => b !== "휴관 여부 확인")
                    .slice(0, 2)
                    .map((b) => (
                      <span
                        key={b}
                        className="bg-surface text-steel rounded-full px-2 py-0.5 text-xs font-medium"
                      >
                        {b}
                      </span>
                    ))}
                </div>
                <h3 className="text-ink text-subheading break-keep">{c.name}</h3>
                <p className="text-steel text-caption flex items-start gap-1 break-keep">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{c.address}</span>
                </p>
                <p className="text-ink text-caption flex items-center gap-1 font-medium">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{c.schedule.label}</span>
                </p>
                <p className="text-steel text-caption leading-relaxed break-keep">{c.note}</p>
              </div>
              {c.phone ? (
                <a
                  href={`tel:${c.phone.replace(/[^\d+]/gu, "")}`}
                  className="text-accent text-label inline-flex min-h-11 items-center gap-1.5 self-start font-semibold hover:underline"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {c.phone}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="weekday-chargers" className="space-y-3">
        <div>
          <h2 id="weekday-chargers" className="text-ink text-heading break-keep">
            평일 주간 전용 충전소 — 관공서 실내 ({weekdayOnly.length}곳)
          </h2>
          <p className="text-steel text-label mt-0.5 break-keep">
            평일 09:00~18:00만 이용할 수 있으며, 저녁 6시 이후·주말·공휴일에는 청사 출입이
            제한됩니다.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {weekdayOnly.map((c) => (
            <li key={c.id} className="surface-group space-y-1.5 p-4">
              <span className="bg-surface text-stone inline-block rounded-full px-2 py-0.5 text-xs font-bold">
                평일 09:00~18:00
              </span>
              <h3 className="text-ink text-subheading break-keep">{c.name}</h3>
              <p className="text-steel text-caption break-keep">{c.address}</p>
              <p className="text-steel text-caption leading-relaxed break-keep">{c.note}</p>
              {c.phone ? (
                <a
                  href={`tel:${c.phone.replace(/[^\d+]/gu, "")}`}
                  className="text-accent text-label inline-flex min-h-11 items-center gap-1.5 font-semibold hover:underline"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {c.phone}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <aside className="surface-group flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="text-steel text-label break-keep">
          대전 성심당 4개 지점의 휠체어·유모차 접근성과 주차 비교도 확인해 보세요.
        </p>
        <Link
          href="/guide/seongsimdang"
          className="pressable bg-surface text-ink hover:bg-elevated-pressed text-label inline-flex min-h-11 items-center rounded-xl px-4 font-semibold"
        >
          성심당 4지점 무장애 비교 보기
        </Link>
      </aside>
    </article>
  );
}
