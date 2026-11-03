"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import {
  OriginSearchField,
  OriginSearchResults,
  useOriginPlaceSearch,
  type RouteOriginPlace
} from "./OriginPlacePicker";

export default function RouteEndpointsCard({
  destinationName,
  origin,
  searching,
  onPickOrigin,
  onChangeOrigin,
  onClose,
  children
}: {
  destinationName: string;
  origin?: RouteOriginPlace | null;
  searching: boolean;
  onPickOrigin?: (place: RouteOriginPlace) => void;
  onChangeOrigin?: () => void;
  onClose?: () => void;
  children?: ReactNode;
}) {
  const search = useOriginPlaceSearch(searching);

  return (
    <div className="border-hairline bg-background overflow-hidden rounded-2xl border">
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1">
        <p className="text-ink text-base font-semibold tracking-[-0.01em]">경로</p>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="text-stone hover:text-ink -my-2 -mr-2 flex h-11 w-11 items-center justify-center rounded-full"
            aria-label="경로 안내 닫기"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="flex gap-3 px-4 pb-3">
        <div className="flex w-3 shrink-0 flex-col items-center pt-2 pb-2" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-blue-100" />
          <span className="border-hairline my-1 w-0 flex-1 border-l-2 border-dotted" />
          <span className="bg-accent ring-accent-soft h-2.5 w-2.5 rounded-full ring-2" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="pb-3">
            <p className="text-steel text-xs font-medium">출발지</p>
            {searching ? (
              <OriginSearchField search={search} />
            ) : (
              <button
                type="button"
                onClick={() => onChangeOrigin?.()}
                className="hover:bg-surface-soft focus-visible:ring-brand-500 -mx-2 mt-0.5 min-h-11 w-[calc(100%+1rem)] rounded-lg px-2 py-0.5 text-left focus-visible:ring-2 focus-visible:outline-none"
                aria-label={`출발지 ${origin?.name ?? "미정"}, 눌러서 바꾸기`}
              >
                <span
                  className={`block truncate text-[15px] font-semibold ${origin ? "text-ink" : "text-steel"}`}
                >
                  {origin?.name ?? "출발지를 입력하세요"}
                </span>
                {origin?.address ? (
                  <span className="text-steel mt-0.5 block truncate text-xs">{origin.address}</span>
                ) : null}
              </button>
            )}
          </div>

          <div className="border-hairline border-t pt-3">
            <p className="text-steel text-xs font-medium">도착지</p>
            <p className="text-ink mt-0.5 truncate text-[15px] font-semibold">{destinationName}</p>
          </div>
        </div>
      </div>

      {searching && (search.loading || search.searched) ? (
        <div className="border-hairline border-t px-3">
          <OriginSearchResults search={search} onSelect={(place) => onPickOrigin?.(place)} />
        </div>
      ) : null}

      {children ? (
        <div className="border-hairline bg-surface-soft border-t px-4 py-3">{children}</div>
      ) : null}
    </div>
  );
}
