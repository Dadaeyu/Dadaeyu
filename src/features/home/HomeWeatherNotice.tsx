"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CloudSun, ExternalLink } from "lucide-react";
import {
  buildHomeWeatherNotice,
  HOME_WEATHER_TIMEOUT_MS,
  OFFICIAL_AIR_QUALITY_HREF,
  OFFICIAL_FORECAST_HREF,
  type HomeWeatherApiPayload,
  type HomeWeatherNotice as HomeWeatherNoticeState
} from "@/features/home/home-weather";

export function HomeWeatherNotice({ easyMode = false }: { easyMode?: boolean }) {
  const [notice, setNotice] = useState<HomeWeatherNoticeState>(() => buildHomeWeatherNotice(null));

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), HOME_WEATHER_TIMEOUT_MS);

    fetch("/api/weather?mode=current", {
      credentials: "omit",
      signal: controller.signal
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: HomeWeatherApiPayload | null) => {
        if (!controller.signal.aborted) setNotice(buildHomeWeatherNotice(payload));
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setNotice(buildHomeWeatherNotice({ status: "unavailable" }));
      })
      .finally(() => window.clearTimeout(timer));

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  if (easyMode) {
    return <EasyWeatherNotice notice={notice} />;
  }

  return <CompactWeatherNotice notice={notice} />;
}

function CompactWeatherNotice({ notice }: { notice: HomeWeatherNoticeState }) {
  const weather = notice.weather;
  const ready = weather.status === "ready";
  const cautions = ready ? weather.cautions : [];
  const summary = ready
    ? [weather.indexLabel, weather.gradeLabel].filter(Boolean).join(" · ")
    : weather.message;

  return (
    <section
      className="border-hairline bg-background rounded-2xl border p-4"
      aria-labelledby="home-weather-title"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className="bg-surface text-steel grid size-10 shrink-0 place-items-center rounded-xl"
          aria-hidden="true"
        >
          <CloudSun className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <h2 id="home-weather-title" className="text-ink text-base leading-6 font-semibold">
              {ready ? `지금 ${weather.area} 날씨` : "지금 대전 날씨"}
            </h2>
            {ready ? (
              <span className="text-stone text-xs">{formatObservedAt(weather.observedAt)}</span>
            ) : null}
          </div>
          <p
            className={`mt-0.5 text-sm leading-5 break-keep ${ready ? "text-ink font-medium tabular-nums" : "text-steel"}`}
          >
            {summary}
          </p>
        </div>
      </div>

      {cautions.length ? (
        <ul className="mt-3 grid gap-1.5" aria-label="지금 이동할 때 주의할 점">
          {cautions.map((caution) => (
            <li
              key={caution}
              className="flex gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[13px] leading-5 break-keep text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {caution}
            </li>
          ))}
        </ul>
      ) : ready && weather.gradeAdvice ? (
        <p className="text-accent mt-2 text-[13px] leading-5 font-semibold break-keep">
          {weather.gradeAdvice}
        </p>
      ) : null}

      <p className="text-steel mt-2 text-[13px] leading-5 break-keep">{notice.season.summary}</p>

      <details className="border-hairline group mt-3 border-t pt-1">
        <summary className="text-steel hover:text-ink flex min-h-11 cursor-pointer items-center text-[13px] font-semibold">
          계절 팁 · 출처
        </summary>
        <ul className="text-steel grid list-disc gap-1 pl-5 text-[13px] leading-5 break-keep">
          {notice.season.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
        <p className="text-stone mt-2 text-xs leading-5 break-keep">
          {ready
            ? [
                weather.tourismClimateLabel ? `보조 정보: ${weather.tourismClimateLabel}` : null,
                `출처: ${weather.source}`
              ]
                .filter(Boolean)
                .join(" · ")
            : "출처: 기상청"}
          . 미세먼지는{" "}
          <a
            href={OFFICIAL_AIR_QUALITY_HREF}
            target="_blank"
            rel="noreferrer"
            className="text-ink inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-2"
          >
            에어코리아 대기질
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          에서 확인하세요.
        </p>
      </details>

      <a
        href={OFFICIAL_FORECAST_HREF}
        target="_blank"
        rel="noreferrer"
        className="border-hairline text-ink bg-background hover:bg-surface focus-visible:ring-accent/40 mt-1 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        공식 예보 보기
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    </section>
  );
}

function EasyWeatherNotice({ notice }: { notice: HomeWeatherNoticeState }) {
  return (
    <section
      className="border-easy-navy rounded-[1.75rem] border-[3px] bg-white p-4 sm:p-6"
      aria-labelledby="easy-home-weather-title"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-3 text-xl font-extrabold">
            <span
              className="border-easy-navy bg-easy-yellow grid size-14 place-items-center rounded-full border-[3px]"
              aria-hidden="true"
            >
              <CloudSun className="h-8 w-8" />
            </span>
            날씨와 계절
          </p>
          <h2
            id="easy-home-weather-title"
            className="mt-3 text-3xl leading-tight font-extrabold break-keep"
          >
            {notice.season.summary}
          </h2>
          <ul className="text-easy-copy mt-3 grid gap-2 text-lg leading-7 font-bold break-keep">
            {notice.season.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>

        <WeatherStatus notice={notice} easyMode />
      </div>

      <WeatherCautions notice={notice} easyMode />
    </section>
  );
}

function WeatherStatus({
  easyMode = false,
  notice
}: {
  easyMode?: boolean;
  notice: HomeWeatherNoticeState;
}) {
  const linkClassName = easyMode
    ? "border-easy-navy text-easy-navy inline-flex min-h-16 items-center justify-center gap-2 rounded-2xl border-[3px] bg-white px-5 text-lg font-extrabold"
    : "border-hairline text-ink hover:bg-brand-50 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-white px-3 text-sm font-semibold transition-colors";

  if (notice.weather.status === "fallback") {
    return (
      <div className={easyMode ? "grid gap-3 lg:w-[24rem]" : "grid gap-3 md:w-[19rem]"}>
        <p
          className={
            easyMode ? "text-easy-copy text-lg leading-7 font-bold" : "text-steel text-sm leading-6"
          }
        >
          {notice.weather.message}
        </p>
        <a href={OFFICIAL_FORECAST_HREF} target="_blank" rel="noreferrer" className={linkClassName}>
          공식 예보 보기
          <ExternalLink className={easyMode ? "h-7 w-7" : "h-4 w-4"} aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <div className={easyMode ? "grid gap-3 lg:w-[24rem]" : "grid gap-2 md:w-[19rem]"}>
      <p
        className={
          easyMode ? "text-xl leading-8 font-extrabold" : "text-ink text-sm leading-6 font-semibold"
        }
      >
        {notice.weather.area} · 관측 {notice.weather.observedAt} 기준
      </p>
      <p
        className={
          easyMode ? "text-easy-copy text-lg leading-7 font-bold" : "text-steel text-sm leading-6"
        }
      >
        {[notice.weather.indexLabel, notice.weather.gradeLabel].filter(Boolean).join(" · ")}
      </p>
      <p
        className={
          easyMode ? "text-easy-copy text-base leading-6 font-bold" : "text-steel text-xs leading-5"
        }
      >
        {notice.weather.note}
      </p>
      {notice.weather.gradeAdvice ? (
        <p
          className={
            easyMode
              ? "text-easy-navy text-base leading-6 font-extrabold"
              : "text-brand-800 text-xs leading-5 font-semibold"
          }
        >
          {notice.weather.gradeAdvice}
        </p>
      ) : null}
      {notice.weather.tourismClimateLabel ? (
        <p
          className={
            easyMode ? "text-easy-copy text-sm leading-5 font-bold" : "text-stone text-xs leading-5"
          }
        >
          보조 정보: {notice.weather.tourismClimateLabel}
        </p>
      ) : null}
      <p
        className={
          easyMode ? "text-easy-copy text-sm leading-5 font-bold" : "text-stone text-xs leading-5"
        }
      >
        출처: {notice.weather.source}
      </p>
      <a href={OFFICIAL_FORECAST_HREF} target="_blank" rel="noreferrer" className={linkClassName}>
        공식 예보 보기
        <ExternalLink className={easyMode ? "h-7 w-7" : "h-4 w-4"} aria-hidden="true" />
      </a>
    </div>
  );
}

function WeatherCautions({
  easyMode = false,
  notice
}: {
  easyMode?: boolean;
  notice: HomeWeatherNoticeState;
}) {
  const cautions = notice.weather.status === "ready" ? notice.weather.cautions : [];
  const linkClass = easyMode
    ? "text-easy-navy inline-flex min-h-12 items-center gap-1.5 text-base font-extrabold underline underline-offset-4"
    : "text-ink inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold underline underline-offset-2";

  return (
    <div
      className={
        easyMode
          ? "border-easy-navy mt-4 border-t-[3px] pt-4"
          : "border-hairline mt-4 border-t pt-3"
      }
    >
      {cautions.length && notice.weather.status === "ready" ? (
        <>
          <h3
            className={
              easyMode
                ? "text-easy-navy flex items-center gap-2 text-xl font-extrabold"
                : "text-ink flex items-center gap-2 text-sm font-semibold"
            }
          >
            <AlertTriangle
              className={easyMode ? "text-easy-danger h-6 w-6" : "text-gold-600 h-4 w-4"}
              aria-hidden="true"
            />
            지금 이동할 때 주의할 점
            <span
              className={easyMode ? "text-easy-copy text-base" : "text-stone text-xs font-normal"}
            >
              (관측 {notice.weather.observedAt} 기준)
            </span>
          </h3>
          <ul
            className={
              easyMode
                ? "text-easy-copy mt-2 grid list-disc gap-2 pl-6 text-lg leading-7 font-bold break-keep"
                : "text-slate mt-1.5 grid list-disc gap-1 pl-5 text-sm leading-6 break-keep"
            }
          >
            {cautions.map((caution) => (
              <li key={caution}>{caution}</li>
            ))}
          </ul>
        </>
      ) : null}
      <p
        className={
          easyMode
            ? "text-easy-copy mt-2 text-base leading-6 font-bold"
            : "text-stone mt-1.5 text-xs leading-5"
        }
      >
        미세먼지는 이 화면에서 확인하지 않아요. 호흡기가 예민하다면 나가기 전에{" "}
        <a href={OFFICIAL_AIR_QUALITY_HREF} target="_blank" rel="noreferrer" className={linkClass}>
          에어코리아 대기질
          <ExternalLink className={easyMode ? "h-5 w-5" : "h-3.5 w-3.5"} aria-hidden="true" />
        </a>
        을 확인하세요.
      </p>
    </div>
  );
}

function formatObservedAt(observedAt: string) {
  const match = observedAt.match(/^(\d{4})-(\d{2})-(\d{2})\s*(.*)$/u);
  if (!match) return `관측 ${observedAt} 기준`;
  const today = new Date();
  const isToday =
    Number(match[1]) === today.getFullYear() &&
    Number(match[2]) === today.getMonth() + 1 &&
    Number(match[3]) === today.getDate();
  return isToday
    ? `오늘 ${match[4]} 관측`
    : `${Number(match[2])}월 ${Number(match[3])}일 ${match[4]} 관측`;
}
