"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, Loader2, Radio } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useConfirmDialog } from "@/components/ui/ConfirmDialog";
import { requireLoginOrRedirect } from "@/lib/auth/require-login-redirect";
import {
  formatReportAge,
  formatReportTimestamp,
  PLACE_REPORT_TYPE_LABELS,
  PLACE_REPORT_TYPES,
  REPORT_CONTENT_MAX,
  type PlaceReportType,
  type PublicPlaceReport
} from "@/lib/place/placeStatusReports";

type ReportsState =
  | {
      contentId: string;
      status: "ok";
      reports: PublicPlaceReport[];
      checkedAt: string;
      available: boolean;
    }
  | { contentId: string; status: "error" };

const TYPE_TONE: Record<PlaceReportType, string> = {
  construction: "bg-gold-50 text-gold-800 dark:text-gold-200",
  facility_unavailable: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  temporary_closure: "bg-surface text-ink",
  info_error: "bg-navy-50 text-navy-700 dark:text-navy-200"
};

const TYPE_HINT: Record<PlaceReportType, string> = {
  construction: "입구·통로 공사로 이동이 어려워요",
  facility_unavailable: "엘리베이터·경사로·장애인 화장실 등을 쓸 수 없어요",
  temporary_closure: "안내된 운영시간과 달리 문을 닫았어요",
  info_error: "운영시간·전화·주소 등 정보가 실제와 달라요"
};

function formatCheckedAt(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(d);
}

// 장소 상세 "실시간 상황"(시민 제보) + "정보 제보" 작성.
// 제보는 tb_place_reports 에 저장되고(관리자 신고 화면·마이페이지 제보 이력과 같은 저장소),
// 공사 중·시설 이용 불가·임시 휴무는 제보 시각과 함께 여기 공개된다.
export default function PlaceLiveStatusSection({
  contentId,
  placeName,
  easyMode
}: {
  contentId: string;
  placeName: string;
  easyMode: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { confirm: dialogConfirm, dialog: loginDialog } = useConfirmDialog();
  const formId = useId();
  const [state, setState] = useState<ReportsState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const [formOpen, setFormOpen] = useState(false);
  const [type, setType] = useState<PlaceReportType | null>(null);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/places/reports?contentId=${encodeURIComponent(contentId)}`, {
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("failed");
        return (await res.json()) as {
          reports: PublicPlaceReport[];
          checkedAt: string;
          available: boolean;
        };
      })
      .then((json) => {
        setNow(Date.now());
        setState({
          contentId,
          status: "ok",
          reports: Array.isArray(json.reports) ? json.reports : [],
          checkedAt: json.checkedAt,
          available: json.available !== false
        });
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setState({ contentId, status: "error" });
      });
    return () => controller.abort();
  }, [contentId, reloadKey]);

  const current = state?.contentId === contentId ? state : null;
  const bodyText = easyMode ? "text-body" : "text-label font-normal";

  const openForm = async () => {
    setSubmitted(null);
    const here = `${window.location.pathname}${window.location.search}`;
    if (!(await requireLoginOrRedirect(user, router, here, dialogConfirm))) return;
    setFormOpen(true);
  };

  const submit = async () => {
    if (!type || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      let res: Response;
      try {
        res = await fetch("/api/places/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentId, placeName, type, content })
        });
      } catch {
        throw new Error("네트워크 연결을 확인해 주세요.");
      }
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "제보를 저장하지 못했습니다.");
      setFormOpen(false);
      setType(null);
      setContent("");
      setSubmitted(
        type === "info_error"
          ? "정보 제보를 저장했어요. 운영자가 확인한 뒤 반영돼요. 마이페이지 '제보 이력'에서 진행 상황을 볼 수 있어요."
          : "상황 제보를 저장했어요. 아래 실시간 상황에 제보 시각과 함께 보여요. 운영자 확인 전까지 '확인 전'으로 표시돼요."
      );
      setReloadKey((n) => n + 1);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "제보를 저장하지 못했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="place-live-status-title" className="space-y-3">
      <div className="flex items-center gap-2">
        <h3 id="place-live-status-title" className="text-ink text-heading">
          실시간 상황
        </h3>
        <span className="text-steel text-caption bg-surface rounded-md px-1.5 py-0.5">
          시민 제보
        </span>
        {current?.status === "ok" && current.checkedAt ? (
          <span className="text-steel text-caption tabular ml-auto">
            {formatCheckedAt(current.checkedAt)} 확인
          </span>
        ) : null}
      </div>

      {!current ? (
        <div role="status" aria-label="최근 제보를 확인하는 중…" className="space-y-2">
          <div className="skeleton h-4 w-3/4" />
          <div className="skeleton h-4 w-1/2" />
        </div>
      ) : current.status === "error" ? (
        <div role="alert" className="bg-surface flex items-center gap-3 rounded-2xl px-4 py-3">
          <p className={`text-ink min-w-0 flex-1 ${bodyText}`}>최근 제보를 불러오지 못했어요</p>
          <button
            type="button"
            onClick={() => setReloadKey((n) => n + 1)}
            className="pressable bg-elevated text-ink text-label min-h-11 shrink-0 rounded-xl px-3 font-semibold"
          >
            다시 불러오기
          </button>
        </div>
      ) : !current.available ? (
        <p className={`text-stone ${bodyText}`}>
          지금은 시민 제보를 볼 수 없어요. 방문 전 전화로 운영 여부를 확인해 주세요.
        </p>
      ) : current.reports.length === 0 ? (
        <div className="bg-surface flex items-start gap-3 rounded-2xl px-4 py-3.5">
          <Radio className="text-steel mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className={`text-ink font-semibold ${easyMode ? "text-body" : "text-label"}`}>
              최근 30일 제보 없음
            </p>
            <p className={`text-steel mt-0.5 ${bodyText}`}>
              공사·시설 이용 불가·임시 휴무 제보가 없어요. 정상 운영을 보장하지는 않아요.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-hairline-soft divide-y">
          {current.reports.map((report) => {
            const label = PLACE_REPORT_TYPE_LABELS[report.type];
            const when = `${formatReportTimestamp(report.createdAt)} 제보 (${formatReportAge(report.createdAt, now)})`;
            const review = report.reviewStatus === "approved" ? "운영자 확인됨" : "운영자 확인 전";
            const stale = report.freshness === "stale";
            return (
              <li
                key={report.id}
                data-speakable="true"
                data-speak-text={[
                  label,
                  report.content,
                  when,
                  review,
                  stale ? "오래된 제보라 지금과 다를 수 있어요" : null
                ]
                  .filter(Boolean)
                  .join(". ")}
                className={`py-3 ${stale ? "opacity-70" : ""}`}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`text-caption rounded-md px-1.5 py-0.5 font-bold ${TYPE_TONE[report.type]}`}
                  >
                    {label}
                  </span>
                  <span className="text-steel text-caption">{review}</span>
                  {stale ? (
                    <span className="bg-surface text-steel text-caption rounded-md px-1.5 py-0.5">
                      오래된 제보 · 지금과 다를 수 있어요
                    </span>
                  ) : null}
                </div>
                {report.content ? (
                  <p className={`text-ink text-body mt-1.5`}>{report.content}</p>
                ) : null}
                <p className="text-stone text-caption tabular mt-1">
                  <time dateTime={report.createdAt}>{when}</time>
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {submitted ? (
        <p
          role="status"
          className="bg-accent-soft text-accent-soft-foreground text-label rounded-2xl p-3.5"
        >
          {submitted}
        </p>
      ) : null}

      {formOpen ? (
        <form
          aria-labelledby={`${formId}-title`}
          className="bg-surface space-y-3 rounded-2xl p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <p id={`${formId}-title`} className="text-ink text-subheading">
            정보 제보
          </p>
          <fieldset>
            <legend className="text-steel text-label mb-2">무엇이 다른가요?</legend>
            <div className="grid gap-1.5">
              {PLACE_REPORT_TYPES.map((value) => (
                <label
                  key={value}
                  className={`pressable flex min-h-12 cursor-pointer items-start gap-2.5 rounded-xl px-3.5 py-2.5 ${
                    type === value ? "bg-accent-soft ring-accent ring-2" : "bg-elevated"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${formId}-type`}
                    value={value}
                    checked={type === value}
                    onChange={() => setType(value)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="text-ink text-body block font-semibold">
                      {PLACE_REPORT_TYPE_LABELS[value]}
                    </span>
                    <span className="text-steel text-caption block">{TYPE_HINT[value]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor={`${formId}-content`} className="text-steel text-label">
              자세한 내용 {type === "info_error" ? "(필수, 5자 이상)" : "(선택)"}
            </label>
            <textarea
              id={`${formId}-content`}
              value={content}
              maxLength={REPORT_CONTENT_MAX}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              placeholder="예: 정문 경사로 공사 중이라 후문(주차장 쪽)으로 들어가야 해요"
              className="bg-elevated text-ink text-body focus:ring-ring mt-1.5 w-full rounded-xl px-3.5 py-2.5 focus:ring-2 focus:outline-none"
            />
            <p className="text-stone text-caption tabular text-right">
              {content.length}/{REPORT_CONTENT_MAX}
            </p>
          </div>
          {submitError ? (
            <p role="alert" className="text-error text-label">
              {submitError}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setSubmitError(null);
              }}
              className="pressable bg-elevated text-ink text-subheading min-h-12 flex-1 rounded-2xl"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={!type || submitting}
              className="pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed text-subheading flex min-h-12 flex-[2] items-center justify-center gap-1.5 rounded-2xl disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {submitError ? "다시 보내기" : "제보 보내기"}
            </button>
          </div>
          <p className="text-steel text-caption">
            제보는 작성 시각과 함께 공개되고(작성자는 공개되지 않아요), 운영자가 확인해 장소 정보에
            반영해요.
          </p>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => void openForm()}
          className="pressable bg-surface text-ink text-label flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl font-semibold"
        >
          <Flag className="h-4 w-4" aria-hidden="true" />
          현장 상황 제보하기
        </button>
      )}
      {loginDialog}
    </section>
  );
}
