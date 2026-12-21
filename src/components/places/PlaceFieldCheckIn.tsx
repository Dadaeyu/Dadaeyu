"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { AccessibilityStatusBadge } from "@/components/ui/AccessibilityStatusBadge";
import {
  FIELD_CHECKIN_MAX_NOTE_LENGTH,
  FIELD_CHECKIN_OPTIONS,
  formatRelativeCheckinTime,
  loadLocalPlaceCheckins,
  mergeCheckins,
  saveLocalPlaceCheckins,
  summarizeFieldCheckins,
  type FieldCheckinTag,
  type PlaceFieldCheckinItem
} from "@/lib/checkins/placeCheckin";
import { useOptionalAuth } from "@/context/AuthContext";

export default function PlaceFieldCheckIn({
  placeKey,
  placeTitle
}: {
  placeKey: string;
  placeTitle: string;
}) {
  const auth = useOptionalAuth();
  const [items, setItems] = useState<PlaceFieldCheckinItem[]>(() =>
    loadLocalPlaceCheckins(placeKey)
  );
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedTag, setSelectedTag] = useState<FieldCheckinTag>("step_free_ok");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const localItems = loadLocalPlaceCheckins(placeKey);
    queueMicrotask(() => {
      if (!cancelled) setItems(localItems);
    });

    fetch(`/api/places/checkins?placeKey=${encodeURIComponent(placeKey)}`, {
      cache: "no-store"
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { items?: PlaceFieldCheckinItem[] } | null) => {
        if (cancelled || !Array.isArray(payload?.items)) return;
        const merged = mergeCheckins(payload.items, localItems);
        setItems(merged);
        saveLocalPlaceCheckins(placeKey, merged);
      })
      .catch(() => {
        // localItems fallback already applied
      });

    return () => {
      cancelled = true;
    };
  }, [placeKey]);

  const summary = useMemo(() => summarizeFieldCheckins(items), [items]);
  const latestNotes = useMemo(() => items.filter((item) => item.note).slice(0, 2), [items]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/places/checkins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placeKey,
          placeTitle,
          tag: selectedTag,
          note: note.trim() || undefined,
          authorLabel: auth?.member?.nickname?.trim() || "방문 이용자"
        })
      });
      const payload = (await response.json().catch(() => null)) as {
        item?: PlaceFieldCheckinItem;
        error?: string;
      } | null;

      if (!response.ok || !payload?.item) {
        setFeedback(payload?.error || "현장 인증을 저장하지 못했어요.");
        return;
      }

      const next = mergeCheckins([payload.item], items);
      setItems(next);
      saveLocalPlaceCheckins(placeKey, next);
      setNote("");
      setComposerOpen(false);
      setFeedback("오늘 현장 인증이 반영되었어요! 다른 여행자에게 큰 도움이 됩니다.");
    } catch {
      setFeedback("연결이 불안정해 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      className="border-brand-200/80 bg-brand-50/40 rounded-2xl border p-3.5 sm:p-4"
      aria-label="이용자 현장 인증 체크인"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="bg-brand-700 grid size-8 shrink-0 place-items-center rounded-xl text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-ink text-xs font-extrabold sm:text-sm">오늘 직접 가봤어요</p>
            <p className="text-steel text-[11px] leading-4 break-keep">
              {summary.latestAt
                ? `${formatRelativeCheckinTime(summary.latestAt)} 이용자 현장 확인 · 누적 ${summary.totalCount}건`
                : "첫 번째 10초 현장 인증을 남겨 주세요"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setComposerOpen((open) => !open);
            setFeedback(null);
          }}
          className="bg-brand-800 hover:bg-brand-900 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-white transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {composerOpen ? "닫기" : "10초 인증"}
        </button>
      </div>

      {summary.totalCount > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {FIELD_CHECKIN_OPTIONS.filter((opt) => summary.countsByTag[opt.tag] > 0).map((opt) => (
            <AccessibilityStatusBadge
              key={opt.tag}
              status={opt.tone}
              label={`${opt.shortLabel} ${summary.countsByTag[opt.tag]}`}
              size="xs"
            />
          ))}
        </div>
      ) : null}

      {latestNotes.length > 0 ? (
        <ul className="mt-2.5 space-y-1.5">
          {latestNotes.map((item) => (
            <li
              key={item.id}
              className="border-hairline rounded-xl border bg-white px-3 py-2 text-xs leading-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink font-bold">{item.authorLabel || "방문 이용자"}</span>
                <span className="text-stone text-[11px]">
                  {formatRelativeCheckinTime(item.createdAt)}
                </span>
              </div>
              <p className="text-slate mt-0.5 break-keep">{item.note}</p>
            </li>
          ))}
        </ul>
      ) : null}

      {feedback ? (
        <p
          role="status"
          className="text-brand-800 mt-2.5 flex items-center gap-1.5 text-xs font-semibold break-keep"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {feedback}
        </p>
      ) : null}

      {composerOpen ? (
        <form onSubmit={handleSubmit} className="border-hairline mt-3 space-y-2.5 border-t pt-3">
          <p className="text-ink text-xs font-bold">지금 현장 상태는 어땠나요?</p>
          <div className="grid grid-cols-2 gap-1.5">
            {FIELD_CHECKIN_OPTIONS.map((opt) => {
              const active = selectedTag === opt.tag;
              return (
                <button
                  key={opt.tag}
                  type="button"
                  onClick={() => setSelectedTag(opt.tag)}
                  aria-pressed={active}
                  className={`min-h-10 rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition-colors ${
                    active
                      ? opt.tone === "confirmed"
                        ? "border-brand-700 bg-brand-700 text-white"
                        : "border-gold-600 bg-gold-600 text-white"
                      : "border-hairline text-slate hover:bg-surface bg-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={note}
            maxLength={FIELD_CHECKIN_MAX_NOTE_LENGTH}
            onChange={(e) => setNote(e.target.value)}
            placeholder="한 줄 현장 팁 (선택, 예: 후문 경사로가 더 완만해요)"
            aria-label="한 줄 현장 팁"
            className="border-hairline w-full rounded-xl border bg-white px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={submitting}
            className="bg-brand-800 hover:bg-brand-900 min-h-10 w-full rounded-xl px-4 text-xs font-bold text-white transition-colors disabled:opacity-50"
          >
            {submitting ? "저장하는 중…" : "현장 인증 남기기"}
          </button>
        </form>
      ) : null}
    </section>
  );
}
