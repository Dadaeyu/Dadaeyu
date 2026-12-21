"use client";

import Image from "next/image";
import { ViewTransition, type CSSProperties } from "react";
import { Heart, Sparkles, Star } from "lucide-react";
import type { SearchPlace } from "@/lib/search/kakaoSearch";
import { LCLSSYSTM1_LABELS } from "@/lib/search/categoryColors";
import { useAccessibility } from "@/context/AccessibilityContext";
import { SymbolIcon } from "@/components/ui/SymbolIcon";
import { CATEGORY_SYMBOL, kakaoCategoryIcon } from "./categoryIcons";
import { getVisitVerdictSpeech, VisitVerdictBadge } from "./VisitVerdictCard";
import { useVisitNeeds } from "./useVisitNeeds";

/** 후기 평점이 실제로 있는지 — null·0 은 "후기 없음"으로 본다(0.0점을 숫자로 보이지 않는다). */
function hasRating(rating: number | null | undefined): rating is number {
  return typeof rating === "number" && rating > 0;
}

/** 목록 메타용 짧은 주소 — 모든 장소가 대전이라 "대전광역시"는 반복 정보다. */
function shortAddress(address?: string) {
  if (!address) return "";
  return address.replace(/^대전(광역시)?\s*/u, "");
}

// 목록과 같은 모양의 로딩 skeleton (64px 썸네일 + 세 줄)
export function SearchResultSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="px-1">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-4 py-3">
          <div className="skeleton h-16 w-16 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="skeleton h-4 w-2/3 rounded-md" />
            <div className="skeleton h-3 w-5/6 rounded-md" />
            <div className="skeleton h-3 w-1/3 rounded-md" />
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
  // 쉬운 화면에서는 장소 이름·주소·분류를 큰 글씨로 보여준다(말줄임 없이 줄바꿈).
  const { easyMode } = useAccessibility();
  const needIds = useVisitNeeds();
  return (
    <ul className="px-1 pb-2">
      {places.map((sp, index) => {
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
        // 방문 판단(배지와 같은 값)은 이름·주소 다음에 읽는다.
        const verdictLabel = getVisitVerdictSpeech(sp.access, isKakao, needIds);
        const resultAriaLabel = [sp.name, sp.address, verdictLabel, ratingLabel, likeLabel]
          .filter(Boolean)
          .join(", ");
        const categoryLabel = isKakao
          ? sp.category?.split(" > ").pop()
          : sp.categoryCode
            ? LCLSSYSTM1_LABELS[sp.categoryCode]
            : undefined;
        const meta = [categoryLabel, shortAddress(sp.address)].filter(Boolean);

        // 판단 배지 — 상세의 방문 판단 카드와 같은 규칙(접근성 요약이 있는 DB 장소·카카오 장소).
        // 요약을 받지 못한 목록(추천 등)은 예전처럼 "내 접근성 맞춤" 배지를 쓴다.
        const hasVerdict = isKakao || sp.access !== undefined;
        const legacyMatched = !hasVerdict && sp.matchedAccessibility;
        const showBadges = hasVerdict || legacyMatched || sp.matchedTheme;
        const thumbIcon = isKakao
          ? kakaoCategoryIcon(sp.category)
          : ((sp.categoryCode ? CATEGORY_SYMBOL[sp.categoryCode] : undefined) ?? "pin");

        return (
          <li
            key={sp.id}
            className={index < 8 ? "animate-rise" : undefined}
            style={index < 8 ? ({ "--stagger": index } as CSSProperties) : undefined}
          >
            <button
              onClick={() => onSelect(sp.id)}
              aria-label={resultAriaLabel}
              data-speakable="true"
              type="button"
              className="pressable-row focus-visible:ring-ring flex min-h-11 w-full items-center gap-3.5 rounded-2xl px-3 py-3 text-left focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
            >
              {sp.image ? (
                <ViewTransition name={`place-${sp.id}`} share="morph" default="none">
                  <span className="bg-surface block h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                    <Image
                      src={sp.image}
                      alt=""
                      width={64}
                      height={64}
                      unoptimized
                      className="h-16 w-16 object-cover opacity-0 transition-opacity duration-300 data-[loaded=true]:opacity-100 motion-reduce:transition-none"
                      onLoad={(e) => e.currentTarget.setAttribute("data-loaded", "true")}
                    />
                  </span>
                </ViewTransition>
              ) : (
                <div
                  aria-hidden="true"
                  className="bg-surface flex h-16 w-16 shrink-0 items-center justify-center rounded-xl"
                >
                  <SymbolIcon name={thumbIcon} size={40} />
                </div>
              )}
              <div className="min-w-0 flex-1" aria-hidden="true">
                <p
                  className={`text-ink text-subheading break-keep ${easyMode ? "" : "line-clamp-1"}`}
                >
                  {sp.name}
                </p>
                {meta.length > 0 ? (
                  <p className={`text-label text-steel mt-0.5 ${easyMode ? "" : "truncate"}`}>
                    {meta.map((part, i) => (
                      <span key={i}>
                        {i > 0 ? <span className="text-mute mx-1">·</span> : null}
                        {part}
                      </span>
                    ))}
                  </p>
                ) : null}
                {sp.average_rating !== undefined || showBadges ? (
                  <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    {hasVerdict ? (
                      <VisitVerdictBadge access={sp.access} isKakao={isKakao} needIds={needIds} />
                    ) : legacyMatched ? (
                      <span className="text-caption bg-accent-soft text-accent-soft-foreground inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold">
                        내 접근성 맞춤
                      </span>
                    ) : null}
                    {sp.matchedTheme ? (
                      <span className="text-caption bg-navy-50 text-navy-700 dark:text-navy-200 inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold">
                        <Sparkles className="h-3 w-3" strokeWidth={2.5} />
                        선호 테마
                      </span>
                    ) : null}
                    {sp.average_rating !== undefined ? (
                      rated ? (
                        <span className="text-label inline-flex items-center gap-0.5">
                          <Star className="text-gold-400 fill-gold-400 h-3.5 w-3.5" />
                          <span className="text-ink tabular font-semibold">
                            {sp.average_rating!.toFixed(1)}
                          </span>
                          {sp.review_count ? (
                            <span className="text-steel tabular">({sp.review_count})</span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-label text-stone">후기 없음</span>
                      )
                    ) : null}
                    {likeCount > 0 ? (
                      <span className="text-label text-steel inline-flex items-center gap-0.5">
                        <Heart className="h-3.5 w-3.5 fill-red-400 text-red-400" />
                        <span className="tabular">{likeCount}</span>
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
