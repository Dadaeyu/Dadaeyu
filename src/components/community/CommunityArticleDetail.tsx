"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft, Calendar } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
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
        className="prose prose-sm md:prose-base prose-headings:text-ink prose-p:text-ink/90 prose-li:text-ink/90 prose-strong:text-ink [&_a]:text-ink dark:prose-invert max-w-none text-[15px] leading-7 break-keep md:text-base [&_a]:underline [&_a]:underline-offset-4 [&_img]:my-3 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl"
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  return (
    <div className="text-ink/90 space-y-3 text-[15px] leading-7 [overflow-wrap:anywhere] break-keep whitespace-pre-wrap md:text-base">
      {lines.map((line, i) => (
        <p key={i}>{line || "\u00A0"}</p>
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
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="-ml-2 flex min-h-11 items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="min-h-11 min-w-11"
          onClick={() => router.push(backHref)}
          aria-label={backLabel}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <span className="text-steel text-sm font-medium">{backLabel}</span>
        {badge ? <div className="ml-auto">{badge}</div> : null}
      </div>

      <article>
        {hero ? <div className="mb-5 overflow-hidden rounded-2xl">{hero}</div> : null}

        <header className="space-y-2.5">
          {titlePrefix}
          <h1 className="text-ink text-[22px] leading-snug font-bold tracking-[-0.02em] [overflow-wrap:anywhere] break-keep">
            {title}
          </h1>
          {summary ? (
            <p className="text-steel text-[15px] leading-relaxed break-keep">{summary}</p>
          ) : null}
          {meta ? (
            <div className="text-stone flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] tabular-nums">
              {meta}
            </div>
          ) : null}
        </header>

        <div className="border-hairline-soft mt-5 border-t pt-5">
          {contentLabel ? (
            <div className="flex gap-3">
              <span
                className="text-steel mt-px w-4 shrink-0 text-[15px] font-bold"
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
          <Badge tone="brand" shape="tag">
            상단 고정
          </Badge>
        ) : (
          <Badge tone="tag" shape="tag">
            공지
          </Badge>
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
        <div
          className={`relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-gradient-to-br ${event.cover_gradient || "from-brand-700 to-navy-800"}`}
        >
          {event.cover_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={event.cover_image_url}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span className="relative z-10 text-6xl" aria-hidden="true">
              {event.emoji || "🎉"}
            </span>
          )}
        </div>
      }
      badge={
        event.badge_label ? (
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${event.badge_color || "bg-brand-300 text-brand-900"}`}
          >
            {event.badge_label}
          </span>
        ) : undefined
      }
      meta={
        event.period_label ? (
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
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
      badge={
        <Badge tone="brand" shape="tag">
          FAQ
        </Badge>
      }
      titlePrefix={<span className="text-steel text-sm font-bold">Q</span>}
      contentLabel="A"
      content={faq.answer}
    />
  );
}
