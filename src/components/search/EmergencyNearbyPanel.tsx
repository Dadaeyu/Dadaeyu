"use client";

import { Clock, ExternalLink, Phone, RefreshCw, X } from "lucide-react";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import {
  EMERGENCY_KIND_CONFIG,
  EMERGENCY_KINDS,
  formatDistance,
  type EmergencyKind,
  type EmergencyPlace
} from "@/lib/search/emergencyNearby";
import type { EmergencySearchState } from "@/hooks/useEmergencyNearby";

const PER_KIND_LIMIT = 3;

const KIND_ICON: Record<EmergencyKind, SymbolIconName> = {
  charger: "battery",
  toilet: "restroom",
  hospital: "hospital",
  pharmacy: "pill",
  tourinfo: "info"
};

function formatTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(d);
}

function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

// 지도 위 "비상·편의 안전망" 패널 — 전동휠체어 급속충전기·개방 장애인 화장실·병원·약국·관광안내소를
// 지도 핀과 함께 목록으로 보여줘 키보드·스크린리더 사용자도 바로 확인하고 전화할 수 있다.
export default function EmergencyNearbyPanel({
  search,
  kinds,
  places,
  selectedPlace,
  onlyOpen = false,
  closedCount = 0,
  easyMode,
  onToggleKind,
  onToggleOnlyOpen,
  onSelect,
  onSearchHere,
  onClose
}: {
  search: EmergencySearchState;
  kinds: EmergencyKind[];
  places: EmergencyPlace[];
  selectedPlace: EmergencyPlace | null;
  onlyOpen?: boolean;
  closedCount?: number;
  easyMode: boolean;
  onToggleKind: (kind: EmergencyKind) => void;
  onToggleOnlyOpen?: () => void;
  onSelect: (id: string) => void;
  onSearchHere: () => void;
  onClose: () => void;
}) {
  const nameText = easyMode ? "text-subheading" : "text-body";
  const grouped = EMERGENCY_KINDS.filter((kind) => kinds.includes(kind)).map((kind) => ({
    kind,
    items: places.filter((place) => place.kind === kind).slice(0, PER_KIND_LIMIT)
  }));
  const showOpenFilter =
    Boolean(onToggleOnlyOpen) &&
    search.status === "done" &&
    (kinds.includes("charger") || kinds.includes("toilet") || closedCount > 0);

  return (
    <section
      aria-labelledby="emergency-nearby-title"
      className="bg-elevated shadow-sheet animate-rise flex max-h-[min(64vh,32rem)] min-h-0 w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl"
    >
      <div className="flex items-center gap-2.5 py-2 pr-1.5 pl-4">
        <SymbolIcon name="ambulance" size={30} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 id="emergency-nearby-title" className="text-ink text-subheading break-keep">
            비상·편의 안전망
          </h2>
          <p className="text-steel text-caption truncate" aria-live="polite">
            {search.status === "loading" ? (
              "지도 중심 주변을 찾는 중…"
            ) : search.status === "done" ? (
              <>
                지도 중심 · <span className="tabular">{formatTime(search.checkedAt)}</span> 조회 ·
                거리순
              </>
            ) : (
              "충전기·화장실·병원·약국"
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="비상·편의 안전망 닫기"
          className="pressable text-steel hover:text-ink hover:bg-surface flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* 모바일에선 보이는 지도 높이가 낮아 목록이 한 줄로 눌리므로, 긴급 호출·종류·목록을 한 스크롤 영역에 둔다. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="grid grid-cols-2 gap-1.5 px-3">
          <a
            href="tel:119"
            className="pressable flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-red-600 px-2.5 text-[length:min(0.875rem,14px)] font-bold whitespace-nowrap text-white hover:bg-red-700"
          >
            <Phone className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            응급 119
          </a>
          <a
            href="tel:15881668"
            aria-label="사랑나눔콜 1588-1668 전화하기"
            className="pressable bg-surface text-ink hover:bg-elevated-pressed flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-2.5 text-[length:min(0.875rem,14px)] font-bold whitespace-nowrap"
          >
            <SymbolIcon name="minibus" size={18} className="shrink-0" />
            사랑나눔콜
          </a>
        </div>

        <div className="grid grid-cols-5 gap-1 px-3 pt-2.5" role="group" aria-label="표시할 시설">
          {EMERGENCY_KINDS.map((kind) => {
            const active = kinds.includes(kind);
            const config = EMERGENCY_KIND_CONFIG[kind];
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleKind(kind)}
                className={`pressable flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[length:min(0.75rem,12px)] font-semibold whitespace-nowrap ${
                  active ? "bg-accent-soft text-accent-soft-foreground" : "bg-surface text-steel"
                }`}
              >
                <SymbolIcon
                  name={KIND_ICON[kind]}
                  size={22}
                  className={active ? "" : "opacity-50 grayscale"}
                />
                <span className="max-w-full truncate">{config.label}</span>
              </button>
            );
          })}
        </div>

        {showOpenFilter ? (
          <div className="px-3 pt-2">
            <button
              type="button"
              role="switch"
              aria-checked={onlyOpen}
              onClick={onToggleOnlyOpen}
              className={`pressable flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-[length:min(0.8125rem,13px)] font-semibold transition-colors ${
                onlyOpen
                  ? "bg-accent-soft text-accent-soft-foreground"
                  : "bg-surface text-steel hover:text-ink"
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5 break-keep">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                지금 이용 가능한 곳만 보기
              </span>
              <span className="shrink-0 text-[length:min(0.75rem,12px)] font-bold whitespace-nowrap">
                {onlyOpen ? "켜짐" : closedCount > 0 ? `종료 ${closedCount}곳 숨기기` : "꺼짐"}
              </span>
            </button>
          </div>
        ) : null}

        {selectedPlace ? (
          <div role="status" className="bg-surface mx-3 mt-2.5 rounded-2xl p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedPlace.availability === "open" ? (
                <span className="bg-accent-soft text-accent-soft-foreground rounded-full px-2 py-0.5 text-[length:min(0.75rem,12px)] font-bold">
                  지금 이용 가능
                </span>
              ) : selectedPlace.availability === "closed" ? (
                <span className="bg-elevated text-stone rounded-full px-2 py-0.5 text-[length:min(0.75rem,12px)] font-bold">
                  현재 운영 종료
                </span>
              ) : null}
              {selectedPlace.sourceLabel ? (
                <span className="text-stone text-[length:min(0.75rem,12px)] font-medium">
                  {selectedPlace.sourceLabel}
                </span>
              ) : null}
            </div>
            <p className={`text-ink mt-1 font-semibold break-keep ${nameText}`}>
              {selectedPlace.name}
            </p>
            <p className="text-steel text-caption mt-0.5 break-keep">
              {EMERGENCY_KIND_CONFIG[selectedPlace.kind].label} ·{" "}
              <span className="tabular">{formatDistance(selectedPlace.distanceM)}</span>
              {selectedPlace.address ? ` · ${selectedPlace.address}` : ""}
            </p>
            {selectedPlace.hoursText ? (
              <p className="text-ink text-caption mt-1 font-medium break-keep">
                {selectedPlace.hoursText}
              </p>
            ) : null}
            {selectedPlace.note ? (
              <p className="text-steel text-caption mt-1 leading-snug break-keep">
                {selectedPlace.note}
              </p>
            ) : null}
            {selectedPlace.badges && selectedPlace.badges.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {selectedPlace.badges.map((badge) => (
                  <span
                    key={badge}
                    className="bg-elevated text-slate rounded-lg px-2 py-0.5 text-[length:min(0.75rem,12px)] font-semibold"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="mt-2.5 flex gap-1.5">
              {selectedPlace.phone ? (
                <a
                  href={telHref(selectedPlace.phone)}
                  aria-label={`${selectedPlace.name} 전화 ${selectedPlace.phone}`}
                  className="pressable bg-accent text-accent-foreground hover:bg-accent-hover text-label flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl font-semibold whitespace-nowrap"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  전화 걸기
                </a>
              ) : (
                <span className="text-steel text-label flex min-h-11 flex-1 items-center justify-center">
                  전화번호 미확인
                </span>
              )}
              {selectedPlace.placeUrl ? (
                <a
                  href={selectedPlace.placeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pressable bg-elevated text-ink text-label flex min-h-11 items-center gap-1 rounded-xl px-3 font-semibold whitespace-nowrap"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  지도 확인
                  <span className="sr-only">(카카오맵, 새 창)</span>
                </a>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="px-3 py-2">
          {search.status === "loading" ? (
            <div
              role="status"
              aria-label="충전기·화장실·병원·약국·안내소를 찾는 중…"
              className="space-y-2 py-2"
            >
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-2 px-1.5">
                  <div className="skeleton h-4 flex-1 rounded-md" />
                  <div className="skeleton h-4 w-10 rounded-md" />
                </div>
              ))}
            </div>
          ) : search.status === "done" ? (
            <>
              {search.failedKinds.length > 0 ? (
                <p
                  role="alert"
                  className="bg-gold-50 text-gold-800 dark:text-gold-200 text-label mb-2 rounded-xl p-2.5 break-keep"
                >
                  {search.failedKinds.map((k) => EMERGENCY_KIND_CONFIG[k].label).join("·")} 검색에
                  실패했어요. 아래 &lsquo;다시 찾기&rsquo;를 눌러 주세요.
                </p>
              ) : null}
              {grouped.length === 0 ? (
                <p className="text-steel text-label py-2 break-keep">
                  표시할 시설 종류를 하나 이상 골라 주세요.
                </p>
              ) : (
                grouped.map(({ kind, items }) => (
                  <div key={kind} className="mb-2">
                    <p className="text-steel text-caption mt-1 mb-0.5 flex items-center gap-1 px-1.5 font-semibold">
                      <SymbolIcon name={KIND_ICON[kind]} size={16} />
                      {EMERGENCY_KIND_CONFIG[kind].label} (가까운 {PER_KIND_LIMIT}곳)
                    </p>
                    {items.length === 0 ? (
                      <p className="text-steel text-label px-1.5 py-1 break-keep">
                        {search.failedKinds.includes(kind)
                          ? "불러오지 못했어요."
                          : onlyOpen
                            ? "지금 이용 가능한 시설이 반경 안에 없어요."
                            : `반경 ${EMERGENCY_KIND_CONFIG[kind].radius / 1000}km 안에서 찾지 못했어요.`}
                      </p>
                    ) : (
                      <ul>
                        {items.map((place) => {
                          const isClosed = place.availability === "closed";
                          return (
                            <li
                              key={place.id}
                              className={`flex items-center gap-1 ${isClosed ? "opacity-65" : ""}`}
                            >
                              <button
                                type="button"
                                onClick={() => onSelect(place.id)}
                                aria-current={selectedPlace?.id === place.id ? "true" : undefined}
                                className={`pressable-row flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-xl px-1.5 text-left ${
                                  selectedPlace?.id === place.id ? "bg-surface" : ""
                                }`}
                              >
                                <span className={`text-ink min-w-0 flex-1 truncate ${nameText}`}>
                                  {place.name}
                                </span>
                                {place.availability === "open" ? (
                                  <span className="bg-accent-soft text-accent-soft-foreground shrink-0 rounded-full px-1.5 py-0.5 text-[length:min(0.6875rem,11px)] font-bold whitespace-nowrap">
                                    가능
                                  </span>
                                ) : isClosed ? (
                                  <span className="bg-surface text-stone shrink-0 rounded-full px-1.5 py-0.5 text-[length:min(0.6875rem,11px)] font-bold whitespace-nowrap">
                                    종료
                                  </span>
                                ) : null}
                                <span className="text-steel text-label tabular shrink-0">
                                  {formatDistance(place.distanceM)}
                                </span>
                              </button>
                              {place.phone ? (
                                <a
                                  href={telHref(place.phone)}
                                  aria-label={`${place.name} 전화 걸기`}
                                  className="pressable bg-accent-soft text-accent-soft-foreground flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                                >
                                  <Phone className="h-4 w-4" aria-hidden="true" />
                                </a>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                ))
              )}
              <p className="text-stone text-caption px-1.5 break-keep">
                대전 무장애·카카오 지도 기준 · 운영·고장 여부는 방문 전 전화로 확인해 주세요.
              </p>
            </>
          ) : null}
        </div>
      </div>

      <div className="border-hairline-soft border-t p-2">
        <button
          type="button"
          onClick={onSearchHere}
          disabled={search.status === "loading"}
          className="pressable bg-surface text-ink text-label flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold break-keep disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          지금 지도 중심에서 다시 찾기
        </button>
      </div>
    </section>
  );
}
