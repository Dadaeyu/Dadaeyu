"use client";

import Image from "next/image";
import { Heart, MapPin, Star } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { SearchPlace } from "@/lib/search/kakaoSearch";
import { useAccessibility } from "@/context/AccessibilityContext";

/** 후기 평점이 실제로 있는지 — null·0 은 "후기 없음"으로 본다(0.0점을 숫자로 보이지 않는다). */
function hasRating(rating: number | null | undefined): rating is number {
  return typeof rating === "number" && rating > 0;
}

// 목록과 같은 모양의 로딩 skeleton (썸네일 + 두 줄)
export function SearchResultSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <div className="bg-surface h-14 w-14 shrink-0 animate-pulse rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="bg-surface h-3.5 w-2/3 animate-pulse rounded" />
            <div className="bg-surface h-3 w-full animate-pulse rounded" />
            <div className="bg-surface h-3 w-1/4 animate-pulse rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

// DB(tourism)/카카오 검색 결과 목록. usePlaceSearch()의 searchPlaces를 그대로 넘기면 된다.
export default function SearchResultList({
  places,
  onSelect
}: {
  places: SearchPlace[];
  onSelect: (id: string) => void;
}) {
  // 쉬운 화면에서는 장소 이름·주소·분류를 큰 글씨로 보여준다.
  const { easyMode } = useAccessibility();
  const nameText = easyMode ? "text-lg font-semibold" : "text-[15px] font-semibold";
  const subText = easyMode ? "text-base" : "text-[13px]";
  return (
    <ul className="divide-hairline divide-y">
      {places.map((sp) => {
        const isKakao = sp.source === "kakao";
        // 읽어주기: "이름, 주소, 별점 N점(또는 후기 없음), 즐겨찾기 N개" 순서로 고정. 화면에 보이는
        // 값과 맞춘다 — 후기가 없으면 화면처럼 "후기 없음", 즐겨찾기 0개는 화면에서 숨기므로 읽지
        // 않는다(카카오 출처는 두 값이 아예 없어 자동으로 빠진다).
        const rated = hasRating(sp.average_rating);
        const ratingLabel =
          sp.average_rating !== undefined
            ? rated
              ? `별점 ${sp.average_rating!.toFixed(1)}점`
              : "후기 없음"
            : null;
        const likeCount = sp.like_count ?? 0;
        const likeLabel = likeCount > 0 ? `즐겨찾기 ${likeCount}개` : null;
        const resultAriaLabel = [sp.name, sp.address, ratingLabel, likeLabel]
          .filter(Boolean)
          .join(", ");
        const kakaoCategory = isKakao && sp.category ? sp.category.split(" > ").pop() : null;

        return (
          <li key={sp.id}>
            <button
              onClick={() => onSelect(sp.id)}
              aria-label={resultAriaLabel}
              data-speakable="true"
              type="button"
              className="group hover:bg-surface-soft active:bg-surface focus-visible:ring-brand-500 flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
            >
              {sp.image ? (
                <Image
                  src={sp.image}
                  alt=""
                  width={56}
                  height={56}
                  unoptimized
                  className="bg-surface h-14 w-14 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="bg-surface flex h-14 w-14 shrink-0 items-center justify-center rounded-xl"
                >
                  <MapPin className={`h-5 w-5 ${isKakao ? "text-tag" : "text-stone"}`} />
                </div>
              )}
              <div className="min-w-0 flex-1" aria-hidden="true">
                <div className="flex min-w-0 items-center gap-1.5">
                  <p
                    className={`text-ink min-w-0 break-keep ${easyMode ? "" : "truncate"} ${nameText}`}
                  >
                    {sp.name}
                  </p>
                  {sp.matchedAccessibility && (
                    <Badge
                      tone="brand"
                      shape="tag"
                      className="shrink-0 px-1.5 py-0.5 text-[10px] leading-none"
                    >
                      접근성
                    </Badge>
                  )}
                  {sp.matchedTheme && (
                    <Badge
                      tone="tag"
                      shape="tag"
                      className="shrink-0 px-1.5 py-0.5 text-[10px] leading-none"
                    >
                      선호테마
                    </Badge>
                  )}
                </div>
                {(kakaoCategory || sp.address) && (
                  <p className={`text-steel mt-0.5 ${easyMode ? "" : "truncate"} ${subText}`}>
                    {kakaoCategory ? (
                      <span className="text-tag font-medium">{kakaoCategory}</span>
                    ) : null}
                    {kakaoCategory && sp.address ? " · " : null}
                    {sp.address}
                  </p>
                )}
                {sp.average_rating !== undefined && (
                  <div className={`text-steel mt-1 flex items-center gap-2 ${subText}`}>
                    {rated ? (
                      <span className="inline-flex items-center gap-0.5">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span className="text-ink font-semibold">
                          {sp.average_rating!.toFixed(1)}
                        </span>
                      </span>
                    ) : (
                      <span>후기 없음</span>
                    )}
                    {likeCount > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Heart className="h-3.5 w-3.5 fill-red-400 text-red-400" />
                        {likeCount}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
