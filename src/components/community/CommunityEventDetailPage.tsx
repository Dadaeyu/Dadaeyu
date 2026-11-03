"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CommunityEventDetailView } from "@/components/community/CommunityArticleDetail";

function DetailStatus({ message, tone = "muted" }: { message: string; tone?: "muted" | "error" }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link
        href="/community?tab=event"
        className="text-steel hover:text-ink inline-flex min-h-11 items-center gap-2 text-sm font-medium transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        이벤트
      </Link>
      <div
        role={tone === "error" ? "alert" : undefined}
        className={`border-hairline rounded-2xl border px-5 py-10 text-center text-sm ${
          tone === "error"
            ? "text-error bg-red-50/50 dark:bg-red-950/20"
            : "text-stone bg-surface-soft"
        }`}
      >
        {message}
      </div>
    </div>
  );
}

export default function CommunityEventDetailPage({ id }: { id: string }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [event, setEvent] = useState<{
    title: string;
    summary: string;
    content: string;
    emoji: string;
    badge_label: string;
    badge_color: string;
    cover_gradient: string;
    cover_image_url?: string | null;
    period_label: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/community/events/${id}`);
        const json = (await res.json().catch(() => ({}))) as {
          event?: {
            title: string;
            summary: string;
            content: string;
            emoji: string;
            badge_label: string;
            badge_color: string;
            cover_gradient: string;
            cover_image_url?: string | null;
            period_label: string;
          };
          error?: string;
        };
        if (!res.ok) throw new Error(json.error ?? "이벤트를 불러오지 못했습니다.");
        if (!cancelled) setEvent(json.event ?? null);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "로드 실패");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div
        role="status"
        aria-label="불러오는 중"
        className="mx-auto max-w-3xl animate-pulse space-y-5"
      >
        <div className="bg-surface h-11 w-28 rounded-xl" />
        <div className="bg-surface aspect-[16/9] rounded-2xl" />
        <div className="space-y-2.5">
          <div className="bg-surface h-6 w-3/4 rounded" />
          <div className="bg-surface h-4 w-32 rounded" />
        </div>
        <div className="border-hairline-soft space-y-2.5 border-t pt-5">
          <div className="bg-surface h-4 w-full rounded" />
          <div className="bg-surface h-4 w-5/6 rounded" />
          <div className="bg-surface h-4 w-2/3 rounded" />
        </div>
      </div>
    );
  }

  if (error || !event) {
    return <DetailStatus message={error ?? "이벤트를 찾을 수 없습니다."} tone="error" />;
  }

  return <CommunityEventDetailView event={event} />;
}
