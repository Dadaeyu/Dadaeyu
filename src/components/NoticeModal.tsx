"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Mascot } from "@/components/ui/Mascot";
import { SymbolIcon } from "@/components/ui/SymbolIcon";
import { cn } from "@/components/ui/utils";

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
  const snoozeRef = useRef(snoozeToday);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    snoozeRef.current = snoozeToday;
    onCloseRef.current = onClose;
  });
  const bodyLines = useMemo(() => notice.content.split(/\r?\n/), [notice.content]);

  // 배경 탭·Esc·끌어내리기·닫기 버튼 — 체크한 "오늘 하루 안 보기"를 그대로 반영한다.
  // BottomSheet 는 onClose 참조가 바뀌면 포커스를 다시 잡으므로 안정된 콜백으로 넘긴다.
  const dismiss = useCallback(() => onCloseRef.current({ snoozeToday: snoozeRef.current }), []);

  return (
    <BottomSheet
      open
      onClose={dismiss}
      title={notice.title}
      hideTitle
      maxHeight="85dvh"
      footer={
        <div className="space-y-2">
          <label className="text-label text-steel has-[:focus-visible]:ring-ring inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg pr-2 select-none has-[:focus-visible]:ring-2">
            <input
              type="checkbox"
              checked={snoozeToday}
              onChange={(e) => setSnoozeToday(e.target.checked)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors",
                snoozeToday ? "bg-accent text-accent-foreground" : "bg-hairline text-elevated"
              )}
            >
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
            <span className={snoozeToday ? "text-ink font-medium" : "font-medium"}>
              오늘 하루 안 보기
            </span>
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
      }
    >
      {/* 제목은 시트의 접근성 이름(숨김 h2)으로 전달되므로 화면용 제목은 중복 낭독을 막는다 */}
      <div className="flex items-end gap-3 pb-1">
        <div className="min-w-0 flex-1">
          <p className="text-caption bg-accent-soft text-accent-soft-foreground inline-flex items-center gap-1 rounded-md py-0.5 pr-1.5 pl-1 font-semibold">
            <SymbolIcon name="megaphone" size={16} />
            공지
          </p>
          <p aria-hidden="true" className="text-title text-ink mt-2 break-words break-keep">
            {notice.title}
          </p>
        </div>
        <Mascot size={80} float className="shrink-0" />
      </div>

      <div className="text-body text-slate mt-3 space-y-2">
        {bodyLines.map((line, idx) => (
          <p key={idx} className="break-words whitespace-pre-wrap">
            {line}
          </p>
        ))}
      </div>
    </BottomSheet>
  );
}
