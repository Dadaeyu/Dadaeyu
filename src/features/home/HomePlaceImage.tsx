"use client";

import { MapPin } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { HOME_IMAGE_QUALITY, resolveHomeImageDelivery } from "@/features/home/homeImage";
import { buildHomeFallbackCopy, normalizeHomeImageSource } from "@/features/home/homePresentation";

/**
 * 대전의 대표 실루엣(보문산·계족산 능선, 한빛탑, 엑스포다리 쌍아치, 갑천 물결)을
 * 절제된 선과 면으로 그려 넣은 다대유 전용 기본 배경.
 */
function DaejeonSkylineArt({ compact }: { compact: boolean }) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="dj-glow" cx="76%" cy="24%" r="52%">
          <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#99f6e4" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#99f6e4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="dj-hill-back" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#0f766e" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id="dj-river" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0d9488" stopOpacity="0.12" />
          <stop offset="50%" stopColor="#2dd4bf" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0d9488" stopOpacity="0.1" />
        </linearGradient>
      </defs>

      {/* 은은한 대전 아침 햇살 글로우 */}
      <rect width="640" height="360" fill="url(#dj-glow)" />

      {/* 보문산 · 계족산 완만한 능선 */}
      <path
        d="M0 285 Q110 218 235 256 T475 234 T640 264 L640 360 L0 360 Z"
        fill="url(#dj-hill-back)"
      />
      <path
        d="M0 308 Q165 258 310 288 T640 272 L640 360 L0 360 Z"
        fill="#0d9488"
        fillOpacity="0.09"
      />

      {/* 엑스포다리 쌍아치 (좌측~중앙) */}
      <g
        fill="none"
        stroke="#0f766e"
        strokeOpacity={compact ? "0.26" : "0.22"}
        strokeLinecap="round"
      >
        <path d="M58 296 Q156 176 268 296" strokeWidth="3.2" />
        <path d="M138 296 Q244 176 356 296" strokeWidth="3.2" />
        {/* 현수 케이블 */}
        <line x1="126" y1="242" x2="126" y2="296" strokeWidth="1.2" strokeOpacity="0.18" />
        <line x1="164" y1="226" x2="164" y2="296" strokeWidth="1.2" strokeOpacity="0.18" />
        <line x1="202" y1="234" x2="202" y2="296" strokeWidth="1.2" strokeOpacity="0.18" />
        <line x1="248" y1="226" x2="248" y2="296" strokeWidth="1.2" strokeOpacity="0.18" />
        <line x1="286" y1="242" x2="286" y2="296" strokeWidth="1.2" strokeOpacity="0.18" />
        <line x1="36" y1="296" x2="390" y2="296" strokeWidth="2.5" strokeOpacity="0.2" />
      </g>

      {/* 한빛탑 실루엣 (우측) */}
      <g transform="translate(502, 114)" opacity={compact ? "0.28" : "0.24"}>
        {/* 원뿔형 본체 */}
        <path d="M22 182 L37 32 L45 32 L60 182 Z" fill="#0f766e" />
        {/* 상단 첨탑 */}
        <line
          x1="41"
          y1="6"
          x2="41"
          y2="34"
          stroke="#0f766e"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="41" cy="6" r="3" fill="#0f766e" />
        {/* 시그니처 전망대 링 */}
        <ellipse
          cx="41"
          cy="86"
          rx="34"
          ry="9.5"
          fill="#ccfbf1"
          stroke="#0f766e"
          strokeWidth="3.2"
        />
        <ellipse
          cx="41"
          cy="102"
          rx="23"
          ry="6"
          fill="none"
          stroke="#0f766e"
          strokeWidth="2"
          strokeOpacity="0.7"
        />
      </g>

      {/* 갑천 물결 리본 */}
      <path
        d="M0 318 C115 302 225 336 355 318 C465 303 555 328 640 314 L640 360 L0 360 Z"
        fill="url(#dj-river)"
      />
      <path
        d="M0 332 C135 318 255 348 395 330 C500 317 575 336 640 326"
        fill="none"
        stroke="#0d9488"
        strokeOpacity="0.22"
        strokeWidth="1.6"
        strokeDasharray="6 8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HomePlaceImage({
  src,
  alt,
  className = "",
  fallbackSources = [],
  compactFallback = false
}: {
  src: string | null;
  alt: string;
  className?: string;
  fallbackSources?: readonly (string | null | undefined)[];
  compactFallback?: boolean;
}) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const candidates = [src, ...fallbackSources]
    .flatMap((source) => {
      const normalized = normalizeHomeImageSource(source);
      return normalized ? [normalized] : [];
    })
    .filter((source, index, allSources) => allSources.indexOf(source) === index);
  const activeSource = candidates.find((source) => !failedSources.includes(source)) ?? null;
  const fallbackCopy = buildHomeFallbackCopy({ compact: compactFallback });

  if (!activeSource) {
    return (
      <span
        className={`text-brand-900 relative isolate block min-h-full overflow-hidden bg-gradient-to-br from-[#eef9f5] via-[#f6fcfa] to-[#e4f3ef] dark:from-[#10241f] dark:via-[#122622] dark:to-[#0d1c19] ${className}`}
        role="img"
        aria-label={`${alt}의 등록된 대표 사진이 없습니다.`}
        data-image-state="fallback"
      >
        <DaejeonSkylineArt compact={compactFallback} />

        <span
          className={`absolute inset-0 z-10 flex items-center justify-center text-center ${
            compactFallback ? "p-2" : "p-4 sm:p-6"
          }`}
        >
          {compactFallback ? (
            <span className="flex flex-col items-center">
              <span className="border-brand-200/80 text-brand-700 grid size-9 place-items-center rounded-2xl border bg-white/88 shadow-sm backdrop-blur-sm sm:size-11 dark:border-white/15 dark:bg-[#172c27]/85 dark:text-emerald-300">
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </span>
              <span className="sr-only">{fallbackCopy.title}</span>
            </span>
          ) : (
            <span className="border-brand-200/70 flex max-w-[17rem] flex-col items-center rounded-3xl border bg-white/78 px-5 py-4 shadow-[0_10px_28px_-14px_rgba(15,118,110,0.22)] backdrop-blur-md dark:border-white/10 dark:bg-[#132521]/82">
              <span className="bg-accent-soft ring-elevated flex size-12 items-center justify-center rounded-2xl ring-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/daiyu-wave.png"
                  alt=""
                  className="h-9 w-9 object-contain"
                  aria-hidden="true"
                />
              </span>
              <span className="text-brand-700 dark:text-brand-300 mt-2 text-[11px] font-bold tracking-[0.12em] uppercase">
                DAEJEON · 다대유
              </span>
              <span className="text-ink mt-1 block text-sm leading-snug font-bold break-keep sm:text-base">
                {fallbackCopy.title}
              </span>
              {fallbackCopy.description ? (
                <span className="text-steel mt-1 hidden text-xs leading-5 break-keep min-[360px]:block">
                  {fallbackCopy.description}
                </span>
              ) : null}
            </span>
          )}
        </span>
      </span>
    );
  }

  const delivery = resolveHomeImageDelivery(activeSource);

  return (
    <Image
      src={delivery.src}
      alt={alt}
      fill
      sizes={
        compactFallback
          ? "(max-width: 639px) 7.5rem, (max-width: 1023px) 25vw, 12rem"
          : "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
      }
      quality={HOME_IMAGE_QUALITY}
      unoptimized={delivery.unoptimized}
      className={className}
      loading="lazy"
      decoding="async"
      data-image-state="loaded"
      onError={() =>
        setFailedSources((currentSources) =>
          currentSources.includes(activeSource) ? currentSources : [...currentSources, activeSource]
        )
      }
    />
  );
}
