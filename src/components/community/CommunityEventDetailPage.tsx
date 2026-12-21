"use client";

import { useEffect, useState } from "react";
import {
  CommunityArticleSkeleton,
  CommunityArticleStatus,
  CommunityEventDetailView
} from "@/components/community/CommunityArticleDetail";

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
    return <CommunityArticleSkeleton backLabel="이벤트" backHref="/community?tab=event" withHero />;
  }

  if (error || !event) {
    return (
      <CommunityArticleStatus
        message={error ?? "이벤트를 찾을 수 없습니다."}
        backLabel="이벤트"
        backHref="/community?tab=event"
      />
    );
  }

  return <CommunityEventDetailView event={event} />;
}
