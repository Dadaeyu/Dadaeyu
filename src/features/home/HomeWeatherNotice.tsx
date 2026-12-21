"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowUpRight, CircleCheck, CloudSun, ExternalLink } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import {
  buildHomeWeatherNotice,
  WARM_CAUTION_C,
  HOME_WEATHER_TIMEOUT_MS,
  OFFICIAL_AIR_QUALITY_HREF,
  OFFICIAL_FORECAST_HREF,
  type HomeWeatherApiPayload,
  type HomeWeatherNotice as HomeWeatherNoticeState
} from "@/features/home/home-weather";

export type HomeWeatherState = {
  notice: HomeWeatherNoticeState;
  loaded: boolean;
  /** 당겨서 새로고침용. 다시 불러오는 동안에도 이전 값을 그대로 보여 준다. */
  reload: () => Promise<void>;
};

/** 현재 대전 날씨(기상청 초단기실황). 홈 인사줄 칩·주의 카드·상세 시트가 같은 값을 쓴다. */
export function useHomeWeather(): HomeWeatherState {
  const [state, setState] = useState<{ notice: HomeWeatherNoticeState; loaded: boolean }>(() => ({
    notice: buildHomeWeatherNotice(null),
    loaded: false
  }));
  const [requestKey, setRequestKey] = useState(0);
  const resolversRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    const timer = window.setTimeout(() => controller.abort(), HOME_WEATHER_TIMEOUT_MS);
    const flush = () => {
      const resolvers = resolversRef.current;
      resolversRef.current = [];
      for (const resolve of resolvers) resolve();
    };

    fetch("/api/weather?mode=current", {
      credentials: "omit",
      signal: controller.signal
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: HomeWeatherApiPayload | null) => {
        if (!disposed) setState({ notice: buildHomeWeatherNotice(payload), loaded: true });
      })
      .catch(() => {
        // 시간 초과(abort)도 여기로 온다 — 화면이 살아 있으면 공식 예보 안내로 대신한다.
        if (!disposed) {
          setState({ notice: buildHomeWeatherNotice({ status: "unavailable" }), loaded: true });
        }
      })
      .finally(() => {
        window.clearTimeout(timer);
        flush();
      });

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [requestKey]);

  const reload = useCallback(
    () =>
      new Promise<void>((resolve) => {
        resolversRef.current.push(resolve);
        setRequestKey((value) => value + 1);
      }),
    []
  );

  return useMemo(() => ({ ...state, reload }), [state, reload]);
}

export function HomeWeatherNotice({ easyMode = false }: { easyMode?: boolean }) {
  const weather = useHomeWeather();

  if (easyMode) {
    return <EasyWeatherNotice notice={weather.notice} />;
  }

  return (
    <section
      className="surface-group p-5"
      aria-labelledby="home-weather-title"
      aria-busy={!weather.loaded}
    >
      <h2 id="home-weather-title" className="text-ink text-heading">
        {weather.notice.weather.status === "ready"
          ? `지금 ${weather.notice.weather.area} 날씨`
          : "지금 대전 날씨"}
      </h2>
      <WeatherDetail notice={weather.notice} loaded={weather.loaded} />
    </section>
  );
}

export function getWeatherSymbolIcon(notice: HomeWeatherNoticeState): SymbolIconName {
  const weather = notice.weather;
  if (weather.status !== "ready") return "cloud";
  const label = weather.gradeLabel ?? "";
  if (label.includes("눈")) return "snow";
  if (label.includes("비") || label.includes("소나기")) return "rain";
  if (weather.temperatureC !== null && weather.temperatureC >= WARM_CAUTION_C) return "sun";
  return "sun-cloud";
}

/** 홈 인사줄 오른쪽의 작은 현재 날씨 칩. 누르면 상세 날씨·계절 팁 시트를 연다. */
export function HomeWeatherChip({ weather }: { weather: HomeWeatherState }) {
  const [open, setOpen] = useState(false);
  const { notice, loaded } = weather;
  const ready = notice.weather.status === "ready" ? notice.weather : null;
  const temperature = ready ? formatTemperature(ready.temperatureC) : null;
  const hasCautions = Boolean(ready?.cautions.length);

  if (!loaded) {
    return (
      <span
        className="skeleton inline-block h-11 w-[5.5rem] shrink-0 rounded-full"
        aria-hidden="true"
      >
        <span className="sr-only" role="status">
          현재 날씨를 불러오는 중입니다.
        </span>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={
          ready
            ? `지금 ${ready.area} ${temperature ? `기온 ${temperature}도` : ""} ${ready.gradeLabel ?? ""}${hasCautions ? ", 이동 주의 있음" : ""}. 날씨 자세히 보기`
                .replace(/\s+/g, " ")
                .trim()
            : "현재 날씨 확인 안 됨. 날씨 안내 보기"
        }
        className="pressable bg-elevated text-ink focus-visible:ring-ring text-label tabular relative inline-flex h-11 shrink-0 items-center gap-1 rounded-full pr-3.5 pl-1.5 font-bold shadow-[0_1px_2px_rgb(0_0_0/0.04)] focus-visible:ring-2 focus-visible:outline-none"
      >
        <SymbolIcon name={getWeatherSymbolIcon(notice)} size={28} />
        <span>{temperature ? `${temperature}°` : "날씨"}</span>
        {hasCautions ? (
          <span
            className="ring-elevated absolute top-1.5 right-1.5 size-2 rounded-full bg-amber-500 ring-2"
            aria-hidden="true"
          />
        ) : null}
      </button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={ready ? `지금 ${ready.area} 날씨` : "지금 대전 날씨"}
        description={ready ? formatObservedAt(ready.observedAt) : undefined}
      >
        <WeatherDetail notice={notice} loaded />
      </BottomSheet>
    </>
  );
}

const CAUTION_ICONS: Partial<Record<SymbolIconName, SymbolIconName>> = {
  rain: "umbrella",
  snow: "snow",
  sun: "thermometer"
};

export function hasHomeWeatherCautions(weather: HomeWeatherState) {
  return (
    weather.loaded &&
    weather.notice.weather.status === "ready" &&
    weather.notice.weather.cautions.length > 0
  );
}

/** 관측 실황에 이동 주의사항이 있을 때만 나타나는 "오늘 이동 주의" 카드. */
export function HomeWeatherCautionCard({ weather }: { weather: HomeWeatherState }) {
  const ready = weather.notice.weather.status === "ready" ? weather.notice.weather : null;
  if (!weather.loaded || !ready || !ready.cautions.length) return null;
  const icon = getWeatherSymbolIcon(weather.notice);
  const temperature = formatTemperature(ready.temperatureC);

  return (
    <section className="surface-group p-5" aria-labelledby="home-weather-caution-title">
      <div className="flex items-center gap-3">
        <span
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-50 dark:bg-amber-950/40"
          aria-hidden="true"
        >
          <SymbolIcon name={CAUTION_ICONS[icon] ?? "warning"} size={32} />
        </span>
        <div className="min-w-0">
          <h2 id="home-weather-caution-title" className="text-ink text-heading">
            오늘 이동 주의
          </h2>
          <p className="text-steel text-label tabular truncate">
            {[
              ready.area,
              temperature ? `${temperature}°C` : null,
              ready.gradeLabel,
              formatObservedAt(ready.observedAt)
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      <ul className="mt-3 grid gap-1.5" aria-label="지금 이동할 때 주의할 점">
        {ready.cautions.map((caution) => (
          <li
            key={caution}
            className="text-label flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 font-medium break-keep text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {caution}
          </li>
        ))}
      </ul>
      <a
        href={OFFICIAL_FORECAST_HREF}
        target="_blank"
        rel="noreferrer"
        className="text-steel hover:text-ink focus-visible:ring-ring text-label mt-2 -mb-2 inline-flex min-h-11 items-center gap-1 rounded-xl font-semibold focus-visible:ring-2 focus-visible:outline-none"
      >
        기상청 공식 예보
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </a>
    </section>
  );
}

function WeatherDetail({ notice, loaded }: { notice: HomeWeatherNoticeState; loaded: boolean }) {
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
    <div>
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
            className="bg-navy-50 grid size-16 shrink-0 place-items-center rounded-2xl"
            aria-hidden="true"
          >
            <SymbolIcon name={getWeatherSymbolIcon(notice)} size={44} />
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
            className="bg-surface grid size-12 shrink-0 place-items-center rounded-2xl"
            aria-hidden="true"
          >
            <SymbolIcon name="cloud" size={32} />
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

      <div className="bg-surface mt-4 rounded-2xl p-4">
        <p className="text-ink text-label font-semibold break-keep">{notice.season.summary}</p>
        <ul className="text-slate text-label mt-1.5 grid list-disc gap-1 pl-4 font-normal break-keep">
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

      <a
        href={OFFICIAL_FORECAST_HREF}
        target="_blank"
        rel="noreferrer"
        className="pressable bg-surface text-ink hover:bg-elevated-pressed focus-visible:ring-ring text-body mt-3 inline-flex h-12 w-full items-center justify-center gap-1 rounded-2xl px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
      >
        기상청 공식 예보
        <ArrowUpRight className="text-steel h-4 w-4" aria-hidden="true" />
      </a>
    </div>
  );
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
