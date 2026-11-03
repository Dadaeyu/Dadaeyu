"use client";

import { useRouter } from "next/navigation";
import { AlertCircle, Calendar, Pin } from "lucide-react";
import { DetailTopBar } from "@/components/community/CommunityDetailChrome";
import {
  CommunityEventCover,
  CommunityEventDdayBadge
} from "@/components/community/CommunityListViews";
import {
  formatCommunityDate,
  formatCommunityDateForSpeech,
  looksLikeHtml,
  renderMultilineText,
  sanitizeCommunityHtml
} from "@/lib/community/format";

type Props = {
  backHref: string;
  backLabel?: string;
  title: string;
  meta?: React.ReactNode;
  badge?: React.ReactNode;
  hero?: React.ReactNode;
  summary?: string;
  content: string;
  /** FAQ처럼 본문 앞에 A 라벨을 둘 때 */
  contentLabel?: string;
  titlePrefix?: React.ReactNode;
};

function ArticleBody({ content }: { content: string }) {
  const isHtml = looksLikeHtml(content);
  const lines = isHtml ? [] : renderMultilineText(content);
  const safeHtml = isHtml ? sanitizeCommunityHtml(content) : "";

  if (isHtml) {
    return (
      <div
        className="prose prose-base prose-headings:text-ink prose-p:text-ink prose-li:text-ink prose-strong:text-ink [&_a]:text-accent dark:prose-invert max-w-none text-base leading-7 break-keep [&_a]:underline [&_a]:underline-offset-4 [&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-2xl"
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  return (
    <div className="text-ink space-y-1 text-base leading-7 [overflow-wrap:anywhere] break-keep whitespace-pre-wrap">
      {lines.map((line, i) => (
        <p key={i}>{line || " "}</p>
      ))}
    </div>
  );
}

export function CommunityArticleDetail({
  backHref,
  backLabel = "목록",
  title,
  meta,
  badge,
  hero,
  summary,
  content,
  contentLabel,
  titlePrefix
}: Props) {
  const router = useRouter();

  return (
    <div className="mx-auto max-w-3xl">
      <DetailTopBar onBack={() => router.push(backHref)} backLabel={backLabel} title={backLabel} />

      <article className="surface-group animate-rise mt-2 overflow-hidden">
        {hero ? <div className="relative">{hero}</div> : null}

        <header className="px-5 pt-5">
          {badge || titlePrefix ? (
            <div className="mb-2 flex items-center gap-2">
              {badge}
              {titlePrefix}
            </div>
          ) : null}
          <h1 className="text-ink text-title [overflow-wrap:anywhere] break-keep">{title}</h1>
          {summary ? <p className="text-steel text-body mt-2 break-keep">{summary}</p> : null}
          {meta ? (
            <div className="text-stone text-label tabular mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-normal">
              {meta}
            </div>
          ) : null}
        </header>

        <div className="border-hairline-soft mx-5 mt-5 border-t pt-5 pb-6">
          {contentLabel ? (
            <div className="flex gap-3">
              <span
                className="text-accent text-subheading w-5 shrink-0 font-bold"
                aria-hidden="true"
              >
                {contentLabel}
              </span>
              <div className="min-w-0 flex-1">
                <ArticleBody content={content} />
              </div>
            </div>
          ) : (
            <ArticleBody content={content} />
          )}
        </div>
      </article>
    </div>
  );
}

// 공지·이벤트·FAQ 상세 공통 로딩 — 실제 카드 모양과 같은 스켈레톤.
export function CommunityArticleSkeleton({
  backLabel,
  backHref,
  withHero = false
}: {
  backLabel: string;
  backHref: string;
  withHero?: boolean;
}) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-3xl">
      <DetailTopBar onBack={() => router.push(backHref)} backLabel={backLabel} title={backLabel} />
      <div role="status" aria-label="불러오는 중" className="surface-group mt-2 overflow-hidden">
        <div aria-hidden="true">
          {withHero ? <div className="skeleton aspect-[2/1] rounded-none" /> : null}
          <div className="p-5">
            <div className="skeleton h-5 w-14 rounded-md" />
            <div className="skeleton mt-3 h-6 w-3/4" />
            <div className="skeleton mt-3 h-3.5 w-28" />
            <div className="mt-6 space-y-2.5">
              <div className="skeleton h-4 w-full" />
              <div className="skeleton h-4 w-5/6" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CommunityArticleStatus({
  message,
  backLabel,
  backHref
}: {
  message: string;
  backLabel: string;
  backHref: string;
}) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-3xl">
      <DetailTopBar onBack={() => router.push(backHref)} backLabel={backLabel} title={backLabel} />
      <div
        role="alert"
        className="surface-group mt-2 flex flex-col items-center px-5 py-12 text-center"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="text-ink text-subheading mt-3 break-keep">{message}</p>
        <button
          type="button"
          onClick={() => router.push(backHref)}
          className="bg-surface text-ink pressable text-label focus-visible:ring-ring mt-4 inline-flex h-11 items-center rounded-xl px-4 font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          {backLabel} 목록으로
        </button>
      </div>
    </div>
  );
}

const TAG_CLASS =
  "text-caption inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold";

export function CommunityNoticeDetailView({
  notice
}: {
  notice: { title: string; content: string; pinned: boolean; published_at: string };
}) {
  return (
    <CommunityArticleDetail
      backHref="/community?tab=notice"
      backLabel="공지사항"
      title={notice.title}
      badge={
        notice.pinned ? (
          <span className={`bg-accent-soft text-accent-soft-foreground ${TAG_CLASS}`}>
            <Pin className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
            필독
          </span>
        ) : (
          <span className={`bg-surface text-steel ${TAG_CLASS}`}>공지</span>
        )
      }
      meta={
        <time
          dateTime={notice.published_at}
          aria-label={`게시일 ${formatCommunityDateForSpeech(notice.published_at)}`}
        >
          {formatCommunityDate(notice.published_at)}
        </time>
      }
      content={notice.content}
    />
  );
}

export function CommunityEventDetailView({
  event
}: {
  event: {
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
}) {
  return (
    <CommunityArticleDetail
      backHref="/community?tab=event"
      backLabel="이벤트"
      title={event.title}
      summary={event.summary || undefined}
      hero={
        <CommunityEventCover
          coverImageUrl={event.cover_image_url}
          coverGradient={event.cover_gradient}
          className="aspect-[2/1] sm:aspect-[16/9]"
        />
      }
      badge={
        <CommunityEventDdayBadge
          periodLabel={event.period_label}
          fallbackLabel={event.badge_label}
          fallbackColor={event.badge_color}
        />
      }
      meta={
        event.period_label ? (
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            {event.period_label}
          </span>
        ) : undefined
      }
      content={event.content}
    />
  );
}

export function CommunityFaqDetailView({ faq }: { faq: { question: string; answer: string } }) {
  return (
    <CommunityArticleDetail
      backHref="/community?tab=faq"
      backLabel="FAQ"
      title={faq.question}
      badge={<span className={`bg-accent-soft text-accent-soft-foreground ${TAG_CLASS}`}>Q</span>}
      contentLabel="A"
      content={faq.answer}
    />
  );
}
