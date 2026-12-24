"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BusFront,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Phone
} from "lucide-react";
import {
  MOBILITY_SUPPORT_BOOKING,
  MOBILITY_SUPPORT_ELIGIBILITY,
  MOBILITY_SUPPORT_SERVICE
} from "@/features/home/mobilitySupportData";

const TRAVEL_GUIDES = [
  { href: "/guide/chargers", label: "전동휠체어 충전기 위치" },
  { href: "/guide/seongsimdang", label: "성심당 지점별 휠체어·유모차 안내" }
];

const SERVICE_PHONE = MOBILITY_SUPPORT_SERVICE.phone;
const SERVICE_PHONE_HREF = MOBILITY_SUPPORT_SERVICE.phoneHref;
const SERVICE_URL = MOBILITY_SUPPORT_SERVICE.url;

export function HomeTravelSupport({ easyMode = false }: { easyMode?: boolean }) {
  if (easyMode) {
    return (
      <section
        className="border-easy-navy rounded-[1.75rem] border-[3px] bg-white p-4 sm:p-6"
        aria-labelledby="easy-travel-support-title"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-3 text-xl font-extrabold">
              <span
                className="border-easy-navy bg-easy-yellow grid size-14 place-items-center rounded-full border-[3px]"
                aria-hidden="true"
              >
                <BusFront className="h-8 w-8" />
              </span>
              대전 이동지원
            </p>
            <h2
              id="easy-travel-support-title"
              className="mt-3 text-3xl leading-tight font-extrabold break-keep"
            >
              사랑나눔콜로 이동을 요청할 수 있어요
            </h2>
            <p className="text-easy-copy mt-2 text-lg leading-7 font-bold break-keep">
              대중교통 이용이 어려운 교통약자를 위한 특별교통수단입니다. 처음 이용한다면 회원 등록이
              먼저 필요해요.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:w-[24rem] lg:grid-cols-1">
            <a
              href={SERVICE_PHONE_HREF}
              aria-label="사랑나눔콜 1588-1668로 전화하기"
              className="border-easy-navy bg-easy-mint flex min-h-20 items-center justify-between gap-4 rounded-2xl border-[3px] px-5 text-xl font-extrabold text-white shadow-[0_7px_0_var(--easy-ledge)] transition-transform active:translate-y-1 active:shadow-[0_3px_0_var(--easy-ledge)]"
            >
              <span className="inline-flex items-center gap-3">
                <Phone className="h-7 w-7" aria-hidden="true" />
                전화하기 {SERVICE_PHONE}
              </span>
            </a>
            <a
              href={SERVICE_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="대전교통약자이동지원센터 공식 안내 새 창에서 보기"
              className="border-easy-navy text-easy-navy flex min-h-20 items-center justify-between gap-4 rounded-2xl border-[3px] bg-white px-5 text-xl font-extrabold shadow-[0_7px_0_var(--easy-ledge)] transition-transform active:translate-y-1 active:shadow-[0_3px_0_var(--easy-ledge)]"
            >
              공식 안내 보기
              <ExternalLink className="h-7 w-7" aria-hidden="true" />
            </a>
          </div>
        </div>

        <TravelSupportDetails easyMode />

        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {TRAVEL_GUIDES.map((guide) => (
            <li key={guide.href}>
              <Link
                href={guide.href}
                className="border-easy-navy text-easy-navy flex min-h-16 items-center justify-between gap-3 rounded-2xl border-[3px] bg-white px-5 py-3 text-xl font-extrabold break-keep"
              >
                {guide.label}
                <ChevronRight className="h-7 w-7 shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section className="surface-group p-5" aria-labelledby="travel-support-title">
      <div className="flex min-w-0 items-center gap-3.5">
        <span
          className="bg-gold-50 text-gold-700 dark:text-gold-300 grid size-12 shrink-0 place-items-center rounded-2xl"
          aria-hidden="true"
        >
          <BusFront className="h-6 w-6" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <h2 id="travel-support-title" className="text-ink text-heading">
            사랑나눔콜
          </h2>
          <p className="text-steel text-label break-keep">
            교통약자 특별교통수단 · 회원 등록 후 이용
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <a
          href={SERVICE_PHONE_HREF}
          aria-label="사랑나눔콜 1588-1668로 전화하기"
          className="pressable bg-accent-soft text-accent-soft-foreground focus-visible:ring-ring text-body tabular inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-4 font-bold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
        >
          <Phone className="h-5 w-5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
          {SERVICE_PHONE}
        </a>
        <a
          href={SERVICE_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="대전교통약자이동지원센터 공식 안내 새 창에서 보기"
          className="pressable bg-surface text-ink hover:bg-elevated-pressed focus-visible:ring-ring text-body inline-flex h-12 items-center justify-center gap-1 rounded-2xl px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
        >
          공식 안내
          <ArrowUpRight className="text-steel h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      </div>

      <TravelSupportDetails />

      <ul className="border-hairline-soft mt-2 border-t pt-2">
        {TRAVEL_GUIDES.map((guide) => (
          <li key={guide.href}>
            <Link
              href={guide.href}
              className="pressable-row text-slate text-label -mx-2 flex min-h-11 items-center justify-between gap-2 rounded-xl px-2 font-semibold break-keep"
            >
              {guide.label}
              <ChevronRight className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TravelSupportDetails({ easyMode = false }: { easyMode?: boolean }) {
  const summaryClass = easyMode
    ? "text-easy-navy flex min-h-16 cursor-pointer items-center rounded-2xl px-1 text-xl font-extrabold"
    : "pressable-row text-slate text-label -mx-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-2 font-semibold [&::-webkit-details-marker]:hidden";
  const headingClass = easyMode
    ? "text-easy-navy text-lg font-extrabold"
    : "text-ink text-label font-semibold";
  const listClass = easyMode
    ? "text-easy-copy mt-2 grid list-disc gap-1.5 pl-6 text-lg leading-7 font-bold break-keep"
    : "text-slate text-label mt-1.5 grid list-disc gap-1 pl-4 font-normal break-keep";
  const noteClass = easyMode
    ? "text-easy-copy text-base leading-6 font-bold"
    : "text-stone text-caption font-normal";

  return (
    <details
      className={
        easyMode
          ? "border-easy-navy mt-4 border-t-[3px] pt-2"
          : "group/support border-hairline-soft mt-4 border-t pt-2"
      }
    >
      <summary className={summaryClass}>
        {easyMode ? "누가 이용할 수 있고, 어떻게 부르나요?" : "이용 대상 · 접수 방법"}
        {easyMode ? null : (
          <ChevronDown
            className="text-stone h-4 w-4 shrink-0 transition-transform group-open/support:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        )}
      </summary>
      <div
        className={
          easyMode
            ? "mt-2 grid gap-4 lg:grid-cols-2"
            : "bg-surface mt-1 grid gap-4 rounded-2xl p-4 md:grid-cols-2"
        }
      >
        <div>
          <h3 className={headingClass}>이용 대상 (회원 등록 필요)</h3>
          <ul className={listClass}>
            {MOBILITY_SUPPORT_ELIGIBILITY.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className={headingClass}>접수 방법</h3>
          <ul className={listClass}>
            {MOBILITY_SUPPORT_BOOKING.map((item) => (
              <li key={item.label}>
                <span className={easyMode ? "text-easy-navy" : "text-ink font-medium"}>
                  {item.label}
                </span>{" "}
                {item.href ? (
                  <a
                    href={item.href}
                    className="underline underline-offset-2"
                    aria-label={item.ariaLabel}
                  >
                    {item.value}
                  </a>
                ) : (
                  item.value
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className={`mt-3 ${noteClass}`}>
        출처: {MOBILITY_SUPPORT_SERVICE.sourceLabel} · 확인일{" "}
        <time dateTime={MOBILITY_SUPPORT_SERVICE.checkedAt}>
          {MOBILITY_SUPPORT_SERVICE.checkedAt}
        </time>
        . 세부 기준·서류·운영 시간은 바뀔 수 있으니 이용 전 공식 안내에서 확인하세요.
      </p>
    </details>
  );
}
