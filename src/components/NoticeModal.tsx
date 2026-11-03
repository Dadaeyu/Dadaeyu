"use client";

import { useMemo, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

export type ActiveNotice = {
  id: number;
  title: string;
  content: string;
  updated_at: string;
};

type NoticeModalProps = {
  notice: ActiveNotice;
  onClose: (opts: { snoozeToday: boolean }) => void;
};

export function getTodayKey(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function snoozeStorageKey(noticeId: number) {
  return `notice_snooze:${noticeId}`;
}

export default function NoticeModal({ notice, onClose }: NoticeModalProps) {
  const [snoozeToday, setSnoozeToday] = useState(false);
  const bodyLines = useMemo(() => notice.content.split(/\r?\n/), [notice.content]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="active-notice-title"
      className="bg-ink/50 fixed inset-0 z-[200] flex items-end justify-center sm:items-center sm:px-4 sm:py-6"
    >
      <div className="bg-elevated shadow-sheet animate-rise flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl">
        <div
          className="bg-hairline mx-auto mt-3 h-[5px] w-9 shrink-0 rounded-full sm:hidden"
          aria-hidden="true"
        />
        <div className="flex items-start justify-between gap-3 px-5 pt-4 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <p className="text-caption bg-accent-soft text-accent-soft-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold">
              <Megaphone className="h-3 w-3" aria-hidden="true" />
              공지
            </p>
            <h2
              id="active-notice-title"
              className="text-title text-ink mt-2 break-words break-keep"
            >
              {notice.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onClose({ snoozeToday })}
            className="text-steel hover:bg-surface hover:text-ink focus-visible:ring-ring -mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
            aria-label="닫기"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        <div className="text-body text-slate min-h-0 flex-1 space-y-2 overflow-y-auto px-5 pt-3 pb-2 sm:px-6">
          {bodyLines.map((line, idx) => (
            <p key={idx} className="break-words whitespace-pre-wrap">
              {line}
            </p>
          ))}
        </div>

        <div className="space-y-2 px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
          <label className="text-label text-steel flex min-h-11 cursor-pointer items-center gap-2 select-none">
            <input
              type="checkbox"
              checked={snoozeToday}
              onChange={(e) => setSnoozeToday(e.target.checked)}
              className="accent-accent h-5 w-5 shrink-0"
            />
            오늘 하루 안 보기
          </label>
          <div className="grid grid-cols-[1fr_1.6fr] gap-2">
            <Button variant="tonal" size="xl" onClick={() => onClose({ snoozeToday: false })}>
              닫기
            </Button>
            <Button size="xl" onClick={() => onClose({ snoozeToday })}>
              확인
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
