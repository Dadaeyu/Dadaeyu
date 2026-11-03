"use client";

import { ExternalLink, Loader2, Phone, RefreshCw, Siren, X } from "lucide-react";
import {
  EMERGENCY_KIND_CONFIG,
  EMERGENCY_KINDS,
  formatDistance,
  type EmergencyKind,
  type EmergencyPlace
} from "@/lib/search/emergencyNearby";
import type { EmergencySearchState } from "@/hooks/useEmergencyNearby";

const PER_KIND_LIMIT = 3;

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

// 지도 위 "비상시 주변시설" 패널 — 지도 핀과 같은 내용을 목록으로도 보여줘서
// 키보드·스크린리더 사용자도 가까운 병원·약국·관광안내소를 고르고 바로 전화할 수 있다.
export default function EmergencyNearbyPanel({
  search,
  kinds,
  places,
  selectedPlace,
  easyMode,
  onToggleKind,
  onSelect,
  onSearchHere,
  onClose
}: {
  search: EmergencySearchState;
  kinds: EmergencyKind[];
  places: EmergencyPlace[];
  selectedPlace: EmergencyPlace | null;
  easyMode: boolean;
  onToggleKind: (kind: EmergencyKind) => void;
  onSelect: (id: string) => void;
  onSearchHere: () => void;
  onClose: () => void;
}) {
  const nameText = easyMode ? "text-base" : "text-sm";
  const grouped = EMERGENCY_KINDS.filter((kind) => kinds.includes(kind)).map((kind) => ({
    kind,
    items: places.filter((place) => place.kind === kind).slice(0, PER_KIND_LIMIT)
  }));

  return (
    <section
      aria-labelledby="emergency-nearby-title"
      className="border-hairline bg-background flex max-h-[min(60vh,28rem)] min-h-0 w-[min(20rem,calc(100vw-5.5rem))] flex-col overflow-hidden rounded-2xl border shadow-lg"
    >
      <div className="border-hairline flex items-center gap-2.5 border-b py-1.5 pr-1.5 pl-3">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50"
        >
          <Siren className="h-4 w-4 text-red-600" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="emergency-nearby-title" className="text-ink text-[15px] font-semibold">
            비상시 주변시설
          </h2>
          <p className="text-steel truncate text-xs" aria-live="polite">
            {search.status === "loading"
              ? "지도 중심 주변을 찾는 중…"
              : search.status === "done"
                ? `지도 중심 기준 · ${formatTime(search.checkedAt)} 조회 · 거리순`
                : "지도 중심 기준"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="비상시 주변시설 닫기"
          className="text-steel hover:text-ink hover:bg-surface-soft flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* 모바일에선 보이는 지도 높이가 낮아 목록이 한 줄로 눌리므로, 119·종류·목록을 한 스크롤 영역에 둔다. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <a
          href="tel:119"
          className="mx-3 mt-3 flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-red-600 text-sm font-semibold whitespace-nowrap text-white hover:bg-red-700 active:scale-[0.98]"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          응급 상황이면 119 전화
        </a>

        <div className="flex flex-wrap gap-1.5 px-3 pt-3" role="group" aria-label="표시할 시설">
          {EMERGENCY_KINDS.map((kind) => {
            const active = kinds.includes(kind);
            const config = EMERGENCY_KIND_CONFIG[kind];
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleKind(kind)}
                className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap md:min-h-9 ${
                  active
                    ? "border-ink text-ink bg-background font-semibold"
                    : "border-hairline text-steel bg-surface"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white"
                  style={{ background: config.color }}
                >
                  {config.short}
                </span>
                {config.label}
              </button>
            );
          })}
        </div>

        {selectedPlace ? (
          <div
            role="status"
            className="border-hairline bg-surface-soft mx-3 mt-3 rounded-xl border p-3"
          >
            <p className={`text-ink font-semibold ${nameText}`}>{selectedPlace.name}</p>
            <p className="text-steel mt-0.5 text-xs">
              {EMERGENCY_KIND_CONFIG[selectedPlace.kind].label} ·{" "}
              {formatDistance(selectedPlace.distanceM)}
              {selectedPlace.address ? ` · ${selectedPlace.address}` : ""}
            </p>
            <div className="mt-2 flex gap-1.5">
              {selectedPlace.phone ? (
                <a
                  href={telHref(selectedPlace.phone)}
                  aria-label={`${selectedPlace.name} 전화 ${selectedPlace.phone}`}
                  className="bg-accent text-accent-foreground hover:bg-accent-hover flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-semibold whitespace-nowrap"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  전화 걸기
                </a>
              ) : (
                <span className="text-steel flex min-h-11 flex-1 items-center justify-center text-xs">
                  전화번호 미확인
                </span>
              )}
              {selectedPlace.placeUrl ? (
                <a
                  href={selectedPlace.placeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-hairline bg-background text-ink flex min-h-11 items-center gap-1 rounded-full border px-3 text-xs font-medium whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  영업 확인
                  <span className="sr-only">(카카오맵, 새 창)</span>
                </a>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="px-3 py-2">
          {search.status === "loading" ? (
            <p role="status" className="text-steel flex items-center gap-1.5 py-3 text-xs">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              병원·약국·관광안내소를 찾는 중…
            </p>
          ) : search.status === "done" ? (
            <>
              {search.failedKinds.length > 0 ? (
                <p role="alert" className="mb-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                  {search.failedKinds.map((k) => EMERGENCY_KIND_CONFIG[k].label).join("·")} 검색에
                  실패했어요. 아래 &lsquo;다시 찾기&rsquo;를 눌러 주세요.
                </p>
              ) : null}
              {grouped.length === 0 ? (
                <p className="text-steel py-2 text-xs">표시할 시설 종류를 하나 이상 골라 주세요.</p>
              ) : (
                grouped.map(({ kind, items }) => (
                  <div key={kind} className="mb-3">
                    <p className="text-steel mb-0.5 text-xs font-semibold">
                      {EMERGENCY_KIND_CONFIG[kind].label} (가까운 {PER_KIND_LIMIT}곳)
                    </p>
                    {items.length === 0 ? (
                      <p className="text-steel py-1 text-xs">
                        {search.failedKinds.includes(kind)
                          ? "불러오지 못했어요."
                          : `반경 ${EMERGENCY_KIND_CONFIG[kind].radius / 1000}km 안에서 찾지 못했어요.`}
                      </p>
                    ) : (
                      <ul>
                        {items.map((place) => (
                          <li key={place.id} className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onSelect(place.id)}
                              aria-current={selectedPlace?.id === place.id ? "true" : undefined}
                              className={`hover:bg-surface-soft flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 text-left ${
                                selectedPlace?.id === place.id ? "bg-surface" : ""
                              }`}
                            >
                              <span className={`text-ink min-w-0 flex-1 truncate ${nameText}`}>
                                {place.name}
                              </span>
                              <span className="text-steel shrink-0 text-xs tabular-nums">
                                {formatDistance(place.distanceM)}
                              </span>
                            </button>
                            {place.phone ? (
                              <a
                                href={telHref(place.phone)}
                                aria-label={`${place.name} 전화 걸기`}
                                className="text-ink hover:bg-surface-soft flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                              >
                                <Phone className="h-4 w-4" aria-hidden="true" />
                              </a>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              )}
              <p className="text-steel text-xs leading-relaxed">
                카카오 지도 기준 · 진료·영업 여부는 전화로 확인해 주세요.
              </p>
            </>
          ) : null}
        </div>
      </div>

      <div className="border-hairline border-t p-2">
        <button
          type="button"
          onClick={onSearchHere}
          disabled={search.status === "loading"}
          className="border-hairline text-ink hover:bg-surface-soft flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border text-[13px] font-semibold whitespace-nowrap disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          지금 지도 중심에서 다시 찾기
        </button>
      </div>
    </section>
  );
}
