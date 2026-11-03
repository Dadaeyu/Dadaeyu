"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  CircleCheck,
  CloudRain,
  CloudSnow,
  CloudSun,
  ExternalLink
} from "lucide-react";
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
  const [loaded, setLoaded] = useState(false);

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
      .finally(() => {
        window.clearTimeout(timer);
        if (!controller.signal.aborted) setLoaded(true);
      });

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  if (easyMode) {
    return <EasyWeatherNotice notice={notice} />;
  }

  return <CompactWeatherNotice notice={notice} loaded={loaded} />;
}

function CompactWeatherNotice({
  notice,
  loaded
}: {
  notice: HomeWeatherNoticeState;
  loaded: boolean;
}) {
  const weather = notice.weather;
  const ready = weather.status === "ready";
  const cautions = ready ? weather.cautions : [];
  const temperature = ready ? formatTemperature(weather.temperatureC) : null;
  const metrics = ready
    ? [
        weather.humidityPercent !== null ? `습도 ${weather.humidityPercent}%` : null,
        weather.windSpeedMs !== null ? `바람 ${weather.windSpeedMs.toFixed(1)}m/s` : null
      ].filter(Boolean)
    : [];

  return (
    <section className="surface-group p-5" aria-labelledby="home-weather-title" aria-busy={!loaded}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="home-weather-title" className="text-ink text-heading">
          {ready ? `지금 ${weather.area} 날씨` : "지금 대전 날씨"}
        </h2>
        {ready ? (
          <span className="text-stone text-caption tabular shrink-0">
            {formatObservedAt(weather.observedAt)}
          </span>
        ) : null}
      </div>

      {!loaded ? (
        <div className="mt-4 flex items-center gap-4" aria-hidden="true">
          <div className="skeleton size-14 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-8 w-24" />
            <div className="skeleton h-3.5 w-40" />
          </div>
          <span className="sr-only" role="status">
            현재 날씨를 불러오는 중입니다.
          </span>
        </div>
      ) : ready ? (
        <div className="mt-3 flex items-center gap-4">
          <span
            className="bg-navy-50 text-navy-600 dark:text-navy-300 grid size-14 shrink-0 place-items-center rounded-2xl"
            aria-hidden="true"
          >
            <WeatherConditionIcon precipitationLabel={weather.gradeLabel} />
          </span>
          <div className="min-w-0 flex-1">
            {temperature ? (
              <p className="text-ink tabular flex items-start text-[2.5rem] leading-none font-bold tracking-tight">
                <span aria-hidden="true">{temperature}</span>
                <span className="text-steel text-heading mt-0.5 ml-0.5" aria-hidden="true">
                  °C
                </span>
                <span className="sr-only">기온 {temperature}도</span>
              </p>
            ) : null}
            <p className="text-slate text-label tabular mt-1.5 truncate">
              {[weather.gradeLabel, ...metrics].filter(Boolean).join(" · ") || weather.indexLabel}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-3.5">
          <span
            className="bg-surface text-steel grid size-12 shrink-0 place-items-center rounded-2xl"
            aria-hidden="true"
          >
            <CloudSun className="h-6 w-6" strokeWidth={2} />
          </span>
          <p className="text-steel text-label break-keep">{weather.message}</p>
        </div>
      )}

      {loaded && cautions.length ? (
        <ul className="mt-4 grid gap-1.5" aria-label="지금 이동할 때 주의할 점">
          {cautions.map((caution) => (
            <li
              key={caution}
              className="text-label flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 font-medium break-keep text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {caution}
            </li>
          ))}
        </ul>
      ) : loaded && ready && weather.gradeAdvice ? (
        <p className="bg-accent-soft text-accent-soft-foreground text-label mt-4 flex gap-2 rounded-xl px-3 py-2.5 font-semibold break-keep">
          <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {weather.gradeAdvice}
        </p>
      ) : null}

      <p className="text-steel text-label mt-3 font-normal break-keep">{notice.season.summary}</p>

      <details className="group/weather border-hairline-soft mt-4 border-t pt-2">
        <summary className="pressable-row text-slate text-label -mx-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-2 font-semibold [&::-webkit-details-marker]:hidden">
          계절 팁 · 출처
          <ChevronDown
            className="text-stone h-4 w-4 shrink-0 transition-transform group-open/weather:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </summary>
        <div className="bg-surface mt-1 rounded-2xl p-4">
          <ul className="text-slate text-label grid list-disc gap-1 pl-4 font-normal break-keep">
            {notice.season.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          <p className="text-stone text-caption mt-2 font-normal break-keep">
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
        </div>
      </details>

      <a
        href={OFFICIAL_FORECAST_HREF}
        target="_blank"
        rel="noreferrer"
        className="pressable bg-surface text-ink hover:bg-elevated-pressed focus-visible:ring-ring text-body mt-2 inline-flex h-12 w-full items-center justify-center gap-1 rounded-2xl px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
      >
        기상청 공식 예보
        <ArrowUpRight className="text-steel h-4 w-4" aria-hidden="true" />
      </a>
    </section>
  );
}

function WeatherConditionIcon({ precipitationLabel }: { precipitationLabel: string | null }) {
  const className = "h-6 w-6";
  if (precipitationLabel?.includes("눈"))
    return <CloudSnow className={className} strokeWidth={2} />;
  if (precipitationLabel?.includes("비") || precipitationLabel?.includes("소나기")) {
    return <CloudRain className={className} strokeWidth={2} />;
  }
  return <CloudSun className={className} strokeWidth={2} />;
}

function formatTemperature(value: number | null) {
  if (value === null || !Number.isFinite(value)) return null;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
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
