"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import { fetchKakaoPlaces } from "@/lib/search/kakaoSearch";

export type RouteOriginPlace = {
  lat: number;
  lng: number;
  name: string;
  address?: string;
};

type OriginSearchResult = { key: string; results: RouteOriginPlace[] };
const EMPTY_RESULT: OriginSearchResult = { key: "", results: [] };

export function useOriginPlaceSearch(enabled: boolean) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<OriginSearchResult>(EMPTY_RESULT);

  // 검색창이 닫히면 입력·결과를 비운다 — effect 안 setState 대신 렌더 중 이전 값 비교로 처리한다.
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  if (prevEnabled !== enabled) {
    setPrevEnabled(enabled);
    if (!enabled) {
      setQuery("");
      setResult(EMPTY_RESULT);
    }
  }

  const trimmed = enabled ? query.trim() : "";

  useEffect(() => {
    if (!trimmed) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void fetchKakaoPlaces(trimmed, undefined, undefined, { originSearch: true })
        .then((places) => {
          if (cancelled) return;
          setResult({
            key: trimmed,
            results: places
              .filter(
                (place) => place.name && Number.isFinite(place.lat) && Number.isFinite(place.lng)
              )
              .map((place) => ({
                lat: place.lat,
                lng: place.lng,
                name: place.name,
                address: place.address
              }))
          });
        })
        .catch(() => {
          if (cancelled) return;
          setResult({ key: trimmed, results: [] });
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed]);

  // 결과는 "지금 입력값"에 대한 응답일 때만 보여준다 — 이전 검색어 응답이 늦게 와도 덮어쓰지 않는다.
  const settled = Boolean(trimmed) && result.key === trimmed;
  return {
    inputId,
    query,
    setQuery,
    results: settled ? result.results : [],
    loading: Boolean(trimmed) && !settled,
    searched: settled
  };
}

export function OriginSearchField({ search }: { search: ReturnType<typeof useOriginPlaceSearch> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { inputId, query, setQuery } = search;

  // 출발지 검색이 열리면(이 필드가 마운트되면) 바로 입력할 수 있게 포커스한다.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <>
      <label className="sr-only" htmlFor={inputId}>
        출발지
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="건물, 역, 주소"
        className="bg-surface text-ink placeholder:text-stone focus:border-brand-500 focus:bg-background focus-visible:ring-brand-500/40 mt-1 h-11 w-full rounded-xl border border-transparent px-3 text-[15px] focus:outline-none focus-visible:ring-2"
        autoComplete="off"
      />
    </>
  );
}

export function OriginSearchResults({
  search,
  onSelect
}: {
  search: ReturnType<typeof useOriginPlaceSearch>;
  onSelect: (place: RouteOriginPlace) => void;
}) {
  return (
    <div className="max-h-48 overflow-y-auto">
      {search.loading ? (
        <p role="status" className="text-steel flex items-center gap-1.5 py-3 text-xs">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          장소를 찾는 중…
        </p>
      ) : null}
      {!search.loading && search.searched && search.results.length === 0 ? (
        <p className="text-steel py-3 text-xs">
          검색 결과가 없어요. 건물명이나 주소를 다시 입력해 주세요.
        </p>
      ) : null}
      {!search.loading && search.results.length > 0 ? (
        <ul className="divide-hairline divide-y">
          {search.results.map((place, index) => (
            <li key={`${place.lat},${place.lng},${index}`}>
              <button
                type="button"
                onClick={() => onSelect(place)}
                className="hover:bg-surface-soft flex min-h-11 w-full items-start gap-2.5 px-1 py-2.5 text-left"
              >
                <MapPin className="text-steel mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="text-ink block truncate text-sm font-semibold">
                    {place.name}
                  </span>
                  {place.address ? (
                    <span className="text-steel mt-0.5 block truncate text-xs">
                      {place.address}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
