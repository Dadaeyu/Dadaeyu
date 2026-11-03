"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Phone } from "lucide-react";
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
  const labelText = easyMode ? "text-base" : "text-[13px]";
  const valueText = easyMode ? "text-base leading-relaxed" : "text-sm leading-relaxed";
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;

  if (!current) {
    return (
      <section aria-labelledby="place-extra-title" aria-busy="true">
        <h4
          id="place-extra-title"
          className="text-ink mb-3 text-base font-semibold tracking-[-0.01em]"
        >
          요금·할인·부가정보
        </h4>
        <p role="status" className={`text-stone ${labelText}`}>
          요금·할인 정보를 불러오는 중…
        </p>
      </section>
    );
  }

  if (current.status === "error") {
    return (
      <section aria-labelledby="place-extra-title">
        <h4
          id="place-extra-title"
          className="text-ink mb-3 text-base font-semibold tracking-[-0.01em]"
        >
          요금·할인·부가정보
        </h4>
        <div role="alert" className="border-hairline rounded-xl border p-3">
          <p className={`text-ink ${labelText}`}>요금·할인 정보를 불러오지 못했어요.</p>
          <button
            type="button"
            onClick={() => setRetryKey((n) => n + 1)}
            className="text-brand-700 mt-1 min-h-11 text-xs font-semibold underline-offset-2 hover:underline md:min-h-8"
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
      <h4 id="place-extra-title" className="text-ink text-base font-semibold tracking-[-0.01em]">
        요금·할인·부가정보
      </h4>

      {/* 할인 — 판단에 가장 중요해 맨 위에, 근거(출처 칸)와 함께 */}
      <div
        data-speakable="true"
        data-speak-text={discountSpeech}
        className={`rounded-xl border p-3 ${info.discount ? "border-hairline bg-background" : "border-amber-200 bg-amber-50"}`}
      >
        <p className={`text-ink font-semibold ${labelText}`}>
          장애인·경로 할인 {info.discount ? "" : "· 정보 미확인"}
        </p>
        {info.discount ? (
          <>
            <p className={`text-slate mt-1 whitespace-pre-line ${valueText}`}>{info.discount}</p>
            <p className="text-stone mt-1 text-[11px]">
              {info.discountSource === "usefee"
                ? "이용요금 안내 중 감면 관련 내용을 모았어요. 대상·증빙은 현장에서 다를 수 있어요."
                : "관광공사 할인 안내 기준이에요. 대상·증빙은 현장에서 다를 수 있어요."}
            </p>
          </>
        ) : (
          <p className={`mt-1 text-amber-900 ${valueText}`}>
            자료에 할인 정보가 없어요. 할인이 없다는 뜻은 아니니 방문 전 공식 홈페이지나 전화로
            확인해 주세요.
          </p>
        )}
      </div>

      {visibleRows.length > 0 ? (
        <dl className="space-y-2.5">
          {visibleRows.map(({ label, value }) => (
            <div key={label} className="flex gap-3">
              <dt className={`text-steel w-16 shrink-0 ${labelText}`}>{label}</dt>
              <dd className={`text-ink min-w-0 break-words whitespace-pre-line ${valueText}`}>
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
          <a
            href={info.homepage}
            target="_blank"
            rel="noopener noreferrer"
            className="border-hairline text-ink hover:bg-surface-soft inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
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
            className="border-hairline text-ink hover:bg-surface-soft inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            예약 페이지
            <span className="sr-only">(새 창)</span>
          </a>
        ) : null}
        {!info.homepage && telHref ? (
          <a
            href={telHref}
            className="border-hairline text-ink hover:bg-surface-soft inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            전화로 확인
          </a>
        ) : null}
      </div>

      <p className="text-stone text-[11px]">
        {sourceDate ? `한국관광공사 자료 기준 ${sourceDate}` : "자료 수정일 미확인"} · 현장 사정에
        따라 바뀔 수 있어요.
      </p>
    </section>
  );
}
