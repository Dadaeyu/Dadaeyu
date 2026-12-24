"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { MapMarker } from "@/components/KakaoMap";
import {
  EMERGENCY_KIND_CONFIG,
  EMERGENCY_KINDS,
  formatDistance,
  type EmergencyKind,
  type EmergencyPlace
} from "@/lib/search/emergencyNearby";

type Center = { lat: number; lng: number };

export type EmergencySearchState =
  | { status: "idle" }
  | { status: "loading"; center: Center }
  | {
      status: "done";
      center: Center;
      checkedAt: string;
      places: EmergencyPlace[];
      failedKinds: EmergencyKind[];
    };

async function fetchKind(kind: EmergencyKind, center: Center, signal: AbortSignal) {
  const params = new URLSearchParams({
    kind,
    lat: center.lat.toFixed(6),
    lng: center.lng.toFixed(6)
  });
  const res = await fetch(`/api/kakao-search/nearby?${params}`, { signal });
  if (!res.ok) throw new Error("failed");
  const json = (await res.json()) as { places?: EmergencyPlace[] };
  return Array.isArray(json.places) ? json.places : [];
}

/**
 * 지도 "비상시 주변시설" 상태. 검색은 사용자가 켜거나 "이 위치에서 다시 찾기"를 누를 때만
 * (이벤트 핸들러에서) 실행한다 — 지도를 움직일 때마다 자동 재검색하지 않아 결과가 흔들리지 않는다.
 */
export function useEmergencyNearby() {
  const [open, setOpen] = useState(false);
  const [kinds, setKinds] = useState<EmergencyKind[]>([...EMERGENCY_KINDS]);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [search, setSearch] = useState<EmergencySearchState>({ status: "idle" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const searchAt = useCallback((center: Center) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setSelectedId(null);
    setSearch({ status: "loading", center });

    void Promise.allSettled(
      EMERGENCY_KINDS.map((kind) => fetchKind(kind, center, controller.signal))
    ).then((results) => {
      if (controller.signal.aborted) return;
      const places: EmergencyPlace[] = [];
      const failedKinds: EmergencyKind[] = [];
      results.forEach((result, index) => {
        if (result.status === "fulfilled") places.push(...result.value);
        else failedKinds.push(EMERGENCY_KINDS[index]);
      });
      setSearch({
        status: "done",
        center,
        checkedAt: new Date().toISOString(),
        places,
        failedKinds
      });
    });
  }, []);

  const openAt = useCallback(
    (center: Center, onlyKinds?: EmergencyKind[]) => {
      if (onlyKinds) setKinds(onlyKinds);
      setOpen(true);
      searchAt(center);
    },
    [searchAt]
  );

  const close = useCallback(() => {
    abortRef.current?.abort();
    setOpen(false);
    setSelectedId(null);
    setSearch({ status: "idle" });
  }, []);

  const toggleKind = useCallback((kind: EmergencyKind) => {
    setKinds((prev) => (prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]));
  }, []);

  const toggleOnlyOpen = useCallback(() => {
    setOnlyOpen((prev) => !prev);
  }, []);

  const kindFilteredPlaces = useMemo(
    () =>
      open && search.status === "done"
        ? search.places.filter((place) => kinds.includes(place.kind))
        : [],
    [kinds, open, search]
  );

  const visiblePlaces = useMemo(
    () =>
      onlyOpen
        ? kindFilteredPlaces.filter((place) => place.availability !== "closed")
        : kindFilteredPlaces,
    [kindFilteredPlaces, onlyOpen]
  );

  const closedCount = useMemo(
    () => kindFilteredPlaces.filter((place) => place.availability === "closed").length,
    [kindFilteredPlaces]
  );

  const markers = useMemo(
    () =>
      visiblePlaces.map((place): MapMarker => ({
        id: place.id,
        lat: place.lat,
        lng: place.lng,
        color:
          place.availability === "closed" ? "#94a3b8" : EMERGENCY_KIND_CONFIG[place.kind].color,
        label: EMERGENCY_KIND_CONFIG[place.kind].short,
        size: "sm",
        zIndex: place.availability === "closed" ? 6 : 7,
        title: `${EMERGENCY_KIND_CONFIG[place.kind].label} ${place.name}${place.availability === "closed" ? " (현재 운영 종료)" : ""}, 지도 중심에서 ${formatDistance(place.distanceM)}`
      })),
    [visiblePlaces]
  );

  const selectedPlace = visiblePlaces.find((place) => place.id === selectedId) ?? null;

  return {
    open,
    openAt,
    close,
    searchAt,
    kinds,
    toggleKind,
    onlyOpen,
    toggleOnlyOpen,
    closedCount,
    search,
    visiblePlaces,
    markers,
    selectedId,
    setSelectedId,
    selectedPlace
  };
}

export function isEmergencyMarkerId(id: string) {
  return id.startsWith("emg_");
}
