"use client";

import { BusFront, ExternalLink, Phone } from "lucide-react";
import {
  MOBILITY_SUPPORT_BOOKING,
  MOBILITY_SUPPORT_ELIGIBILITY,
  MOBILITY_SUPPORT_SERVICE
} from "@/features/home/mobilitySupportData";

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
              className="border-easy-navy bg-easy-mint flex min-h-20 items-center justify-between gap-4 rounded-2xl border-[3px] px-5 text-xl font-extrabold text-white shadow-[0_7px_0_var(--color-easy-navy)] transition-transform active:translate-y-1 active:shadow-[0_3px_0_var(--color-easy-navy)]"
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
              className="border-easy-navy text-easy-navy flex min-h-20 items-center justify-between gap-4 rounded-2xl border-[3px] bg-white px-5 text-xl font-extrabold shadow-[0_7px_0_var(--color-easy-navy)] transition-transform active:translate-y-1 active:shadow-[0_3px_0_var(--color-easy-navy)]"
            >
              공식 안내 보기
              <ExternalLink className="h-7 w-7" aria-hidden="true" />
            </a>
          </div>
        </div>

        <TravelSupportDetails easyMode />
      </section>
    );
  }

  return (
    <section
      className="border-hairline bg-background rounded-2xl border p-4"
      aria-labelledby="travel-support-title"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className="bg-accent-soft text-accent-soft-foreground grid size-10 shrink-0 place-items-center rounded-xl"
          aria-hidden="true"
        >
          <BusFront className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 id="travel-support-title" className="text-ink text-base leading-6 font-semibold">
            사랑나눔콜 <span className="text-stone text-[13px] font-medium">대전 특별교통수단</span>
          </h2>
          <p className="text-steel mt-0.5 text-sm leading-5 break-keep">
            교통약자 이동 지원 · 처음이면 회원 등록이 필요해요
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a
          href={SERVICE_PHONE_HREF}
          aria-label="사랑나눔콜 1588-1668로 전화하기"
          className="bg-accent-soft text-accent-soft-foreground focus-visible:ring-accent/40 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap tabular-nums transition-[opacity,transform] hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98] motion-reduce:transform-none"
        >
          <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
          {SERVICE_PHONE}
        </a>
        <a
          href={SERVICE_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="대전교통약자이동지원센터 공식 안내 새 창에서 보기"
          className="border-hairline text-ink bg-background hover:bg-surface focus-visible:ring-accent/40 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          공식 안내
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      </div>

      <TravelSupportDetails />
    </section>
  );
}

function TravelSupportDetails({ easyMode = false }: { easyMode?: boolean }) {
  const summaryClass = easyMode
    ? "text-easy-navy flex min-h-16 cursor-pointer items-center rounded-2xl px-1 text-xl font-extrabold"
    : "text-steel hover:text-ink flex min-h-11 cursor-pointer items-center text-[13px] font-semibold";
  const headingClass = easyMode
    ? "text-easy-navy text-lg font-extrabold"
    : "text-ink text-[13px] font-semibold";
  const listClass = easyMode
    ? "text-easy-copy mt-2 grid list-disc gap-1.5 pl-6 text-lg leading-7 font-bold break-keep"
    : "text-steel mt-1.5 grid list-disc gap-1 pl-5 text-sm leading-6 break-keep";
  const noteClass = easyMode
    ? "text-easy-copy text-base leading-6 font-bold"
    : "text-stone text-xs leading-5";

  return (
    <details
      className={
        easyMode
          ? "border-easy-navy mt-4 border-t-[3px] pt-2"
          : "border-hairline mt-3 border-t pt-1"
      }
    >
      <summary className={summaryClass}>누가 이용할 수 있고, 어떻게 부르나요?</summary>
      <div
        className={easyMode ? "mt-2 grid gap-4 lg:grid-cols-2" : "mt-2 grid gap-4 md:grid-cols-2"}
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
