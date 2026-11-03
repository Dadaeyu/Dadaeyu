"use client";

import { useEffect, useState } from "react";
import { BadgePercent, ExternalLink, Phone, AlertTriangle } from "lucide-react";
import { formatSourceDate, type PlaceExtraInfo } from "@/lib/place/placeExtraInfo";

type LoadState =
  | { contentId: string; status: "ok"; info: PlaceExtraInfo }
  | { contentId: string; status: "error" };

// 장소 상세 "요금·할인·부가정보". 값이 없으면 숨기지 않고 "정보 미확인"으로 밝히고,
// 확인할 수 있는 곳(공식 홈페이지·전화)을 바로 옆에 둔다.
export default function PlaceExtraInfoSection({
  contentId,
  phone,
  easyMode
}: {
  contentId: string;
  phone: string | null;
  easyMode: boolean;
}) {
  const [state, setState] = useState<LoadState | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/places/extra?contentId=${encodeURIComponent(contentId)}`, {
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("failed");
        return (await res.json()) as PlaceExtraInfo;
      })
      .then((info) => setState({ contentId, status: "ok", info }))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setState({ contentId, status: "error" });
      });
    return () => controller.abort();
  }, [contentId, retryKey]);

  const current = state?.contentId === contentId ? state : null;
  const labelText = easyMode ? "text-body" : "text-label";
  const valueText = easyMode ? "text-subheading font-normal" : "text-body";
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;
  const title = (
    <h3 id="place-extra-title" className="text-ink text-heading">
      요금·할인
    </h3>
  );
  const linkButton =
    "pressable bg-surface text-ink text-label inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 font-semibold";

  if (!current) {
    return (
      <section aria-labelledby="place-extra-title" aria-busy="true" className="space-y-3">
        {title}
        <p role="status" className="sr-only">
          요금·할인 정보를 불러오는 중…
        </p>
        <div className="skeleton h-20 w-full rounded-2xl" aria-hidden="true" />
        <div className="skeleton h-4 w-2/3" aria-hidden="true" />
      </section>
    );
  }

  if (current.status === "error") {
    return (
      <section aria-labelledby="place-extra-title" className="space-y-3">
        {title}
        <div role="alert" className="bg-surface flex items-center gap-3 rounded-2xl px-4 py-3">
          <p className={`text-ink min-w-0 flex-1 ${labelText}`}>
            요금·할인 정보를 불러오지 못했어요
          </p>
          <button
            type="button"
            onClick={() => setRetryKey((n) => n + 1)}
            className="pressable bg-elevated text-ink text-label min-h-11 shrink-0 rounded-xl px-3 font-semibold"
          >
            다시 불러오기
          </button>
        </div>
      </section>
    );
  }

  const { info } = current;
  const rows: Array<{ label: string; value: string | null }> = [
    { label: "이용요금", value: info.fee },
    { label: "주차", value: info.parking },
    { label: "주차요금", value: info.parkingFee },
    { label: "유모차", value: info.babyCarriage },
    { label: "소요시간", value: info.spendTime }
  ];
  const visibleRows = rows.filter((row) => row.value);
  const sourceDate = formatSourceDate(info.sourceModifiedAt);
  const discountSpeech = info.discount
    ? `장애인·경로 할인, ${info.discount.replace(/\n/g, ", ")}`
    : "장애인·경로 할인 정보 미확인. 방문 전 공식 홈페이지나 전화로 확인해 주세요.";

  return (
    <section aria-labelledby="place-extra-title" className="space-y-3">
      {title}

      {/* 할인 — 판단에 가장 중요해 맨 위에, 근거(출처 칸)와 함께 */}
      <div
        data-speakable="true"
        data-speak-text={discountSpeech}
        className={`flex items-start gap-3 rounded-2xl p-4 ${info.discount ? "bg-accent-soft" : "bg-gold-50"}`}
      >
        <span
          className={`bg-elevated flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${info.discount ? "text-accent" : "text-gold-600 dark:text-gold-300"}`}
        >
          {info.discount ? (
            <BadgePercent className="h-5 w-5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={`font-bold ${labelText} ${info.discount ? "text-accent-soft-foreground" : "text-gold-800 dark:text-gold-200"}`}
          >
            장애인·경로 할인{info.discount ? "" : " · 정보 미확인"}
          </p>
          {info.discount ? (
            <>
              <p className={`text-ink mt-1 whitespace-pre-line ${valueText}`}>{info.discount}</p>
              <p className="text-steel text-caption mt-1.5">
                {info.discountSource === "usefee"
                  ? "이용요금 안내 중 감면 내용 · 대상·증빙은 현장 확인"
                  : "관광공사 할인 안내 기준 · 대상·증빙은 현장 확인"}
              </p>
            </>
          ) : (
            <p className={`text-gold-900 dark:text-gold-100 mt-1 ${labelText} font-normal`}>
              자료에 없음 · 할인이 없다는 뜻은 아니에요. 방문 전 홈페이지나 전화로 확인해 주세요.
            </p>
          )}
        </div>
      </div>

      {visibleRows.length > 0 ? (
        <dl className="divide-hairline-soft divide-y">
          {visibleRows.map(({ label, value }) => (
            <div key={label} className="flex gap-3 py-3">
              <dt className={`text-steel w-[4.75rem] shrink-0 ${labelText}`}>{label}</dt>
              <dd
                className={`text-ink min-w-0 flex-1 break-words whitespace-pre-line ${valueText}`}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={`text-stone ${labelText}`}>요금·주차 등 부가정보: 정보 미확인</p>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        {info.homepage ? (
          <a href={info.homepage} target="_blank" rel="noopener noreferrer" className={linkButton}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            공식 홈페이지
            <span className="sr-only">(새 창)</span>
          </a>
        ) : (
          <span className={`text-stone inline-flex min-h-11 items-center ${labelText}`}>
            공식 홈페이지: 정보 미확인
          </span>
        )}
        {info.reservationUrl ? (
          <a
            href={info.reservationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkButton}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            예약 페이지
            <span className="sr-only">(새 창)</span>
          </a>
        ) : null}
        {!info.homepage && telHref ? (
          <a href={telHref} className={linkButton}>
            <Phone className="h-4 w-4" aria-hidden="true" />
            전화로 확인
          </a>
        ) : null}
      </div>

      <p className="text-stone text-caption">
        {sourceDate ? `한국관광공사 자료 기준 ${sourceDate}` : "자료 수정일 미확인"} · 현장 사정에
        따라 바뀔 수 있어요
      </p>
    </section>
  );
}
