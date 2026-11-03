"use client";

import Link from "next/link";
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Eye,
  Heart,
  HelpCircle,
  Inbox,
  MessageCircle,
  Pin,
  type LucideIcon
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { CommunityLevelBadge } from "@/components/community/CommunityLevelBadge";
import {
  formatCommunityDate,
  formatCommunityDateForSpeech,
  formatCommunityAuthorName,
  formatCommunityListDate,
  buildCommunityMetaSpeech
} from "@/lib/community/format";
import { formatCommunityLevelForSpeech } from "@/lib/community/levels";

export type BoardListItem = {
  id: number;
  board_nm: string;
  title: string;
  writer_nm: string;
  writer_community_level?: number;
  view_cnt: number;
  like_cnt: number;
  comment_cnt: number;
  notice_yn: boolean;
  created_at: string;
};

export type NoticeListItem = {
  id: number;
  title: string;
  pinned: boolean;
  published_at: string;
};

export type EventListItem = {
  id: number;
  title: string;
  summary: string;
  emoji: string;
  badge_label: string;
  badge_color: string;
  cover_gradient: string;
  cover_image_url: string | null;
  period_label: string;
};

export type FaqListItem = {
  id: number;
  question: string;
  answer?: string;
};

function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="불러오는 중"
      className="divide-hairline-soft border-hairline divide-y overflow-hidden rounded-2xl border"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="animate-pulse px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="bg-surface h-5 w-10 rounded-md" />
            <div className="bg-surface h-4 w-2/3 rounded" />
          </div>
          <div className="bg-surface mt-2.5 h-3 w-1/2 rounded" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ message, icon: Icon = Inbox }: { message: string; icon?: LucideIcon }) {
  return (
    <div className="border-hairline flex flex-col items-center gap-2 rounded-2xl border px-5 py-12 text-center">
      <Icon className="text-stone h-6 w-6" aria-hidden="true" />
      <p className="text-steel text-sm">{message}</p>
    </div>
  );
}

function CountStat({ icon: Icon, value }: { icon: LucideIcon; value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 tabular-nums">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {value}
    </span>
  );
}

export function CommunityBoardList({
  loading,
  items
}: {
  loading: boolean;
  items: BoardListItem[];
}) {
  if (loading) return <ListSkeleton rows={5} />;
  if (items.length === 0) return <EmptyState message="아직 게시글이 없어요." />;

  return (
    <ul className="border-hairline divide-hairline-soft divide-y overflow-hidden rounded-2xl border">
      {items.map((post) => {
        const author = formatCommunityAuthorName(post.writer_nm);
        return (
          <li key={post.id}>
            <Link
              href={`/community/${post.id}`}
              aria-label={buildCommunityMetaSpeech({
                title: `${post.notice_yn ? "공지" : post.board_nm} 게시글, ${post.title}`,
                level: formatCommunityLevelForSpeech(post.writer_community_level),
                author,
                createdAt: post.created_at,
                extra: [
                  `조회 ${post.view_cnt}회`,
                  `즐겨찾기 ${post.like_cnt === 0 ? "영" : post.like_cnt}개`,
                  `댓글 ${post.comment_cnt}개`
                ]
              })}
              data-speakable="true"
              className={`hover:bg-surface-soft focus-visible:ring-ring/50 group block px-4 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:px-5 ${
                post.notice_yn ? "bg-surface-soft" : "bg-background"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <Badge tone={post.notice_yn ? "warn" : "tag"} shape="tag" className="shrink-0">
                  {post.notice_yn ? "공지" : post.board_nm}
                </Badge>
                <h3
                  aria-hidden="true"
                  className="text-ink min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em] sm:text-base"
                >
                  {post.title}
                </h3>
              </div>
              <div
                aria-hidden="true"
                className="text-stone mt-1.5 flex min-w-0 items-center gap-1.5 text-xs sm:text-[13px]"
              >
                <CommunityLevelBadge
                  level={post.writer_community_level}
                  size="sm"
                  showLabel={false}
                  className="shrink-0"
                />
                <span className="text-steel min-w-0 truncate">{author}</span>
                <span className="shrink-0">·</span>
                <time className="shrink-0 tabular-nums" dateTime={post.created_at}>
                  {formatCommunityListDate(post.created_at)}
                </time>
                <span className="ml-auto flex shrink-0 items-center gap-2 pl-1">
                  <CountStat icon={Eye} value={post.view_cnt} />
                  <CountStat icon={Heart} value={post.like_cnt} />
                  <CountStat icon={MessageCircle} value={post.comment_cnt} />
                </span>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function CommunityNoticeList({
  loading,
  items
}: {
  loading: boolean;
  items: NoticeListItem[];
}) {
  if (loading) return <ListSkeleton rows={4} />;
  if (items.length === 0) return <EmptyState message="등록된 공지가 없습니다." />;

  return (
    <ul className="border-hairline divide-hairline-soft divide-y overflow-hidden rounded-2xl border">
      {items.map((notice) => (
        <li key={notice.id}>
          <Link
            href={`/community/notice/${notice.id}`}
            aria-label={[
              notice.pinned ? "고정 공지" : "공지",
              notice.title,
              formatCommunityDateForSpeech(notice.published_at)
            ]
              .filter(Boolean)
              .join(", ")}
            data-speakable="true"
            className={`hover:bg-surface-soft focus-visible:ring-ring/50 flex min-h-[3.75rem] items-center gap-3 px-4 py-3.5 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:px-5 ${
              notice.pinned ? "bg-surface-soft" : "bg-background"
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5">
                {notice.pinned ? (
                  <Pin className="text-ink h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : null}
                <h3 className="text-ink min-w-0 flex-1 truncate text-[15px] font-semibold tracking-[-0.01em] sm:text-base">
                  {notice.title}
                </h3>
              </div>
              <p className="text-stone mt-1 text-xs tabular-nums sm:text-[13px]">
                {notice.pinned ? "고정 · " : ""}
                {formatCommunityDate(notice.published_at)}
              </p>
            </div>
            <ChevronRight className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function CommunityEventGrid({
  loading,
  items
}: {
  loading: boolean;
  items: EventListItem[];
}) {
  if (loading) {
    return (
      <div
        role="status"
        aria-label="불러오는 중"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="border-hairline animate-pulse overflow-hidden rounded-2xl border">
            <div className="bg-surface aspect-[16/9]" />
            <div className="space-y-2 p-4">
              <div className="bg-surface h-4 w-3/4 rounded" />
              <div className="bg-surface h-3 w-1/2 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (items.length === 0) return <EmptyState message="등록된 이벤트가 없습니다." icon={Calendar} />;

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((ev) => (
        <li key={ev.id} className="min-w-0">
          <Link
            href={`/community/event/${ev.id}`}
            className="group border-hairline bg-background hover:border-stone/60 focus-visible:ring-ring/50 flex h-full flex-col overflow-hidden rounded-2xl border transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <div
              className={`relative aspect-[16/9] overflow-hidden bg-gradient-to-br ${ev.cover_gradient || "from-brand-700 to-navy-800"}`}
            >
              {ev.cover_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ev.cover_image_url}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none"
                />
              ) : (
                <span
                  className="absolute inset-0 grid place-items-center text-5xl"
                  aria-hidden="true"
                >
                  {ev.emoji || "🎉"}
                </span>
              )}
              {ev.badge_label ? (
                <span
                  className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap shadow-sm ${ev.badge_color || "bg-brand-300 text-brand-900"}`}
                >
                  {ev.badge_label}
                </span>
              ) : null}
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-4">
              <h3 className="text-ink line-clamp-2 text-base leading-snug font-semibold tracking-[-0.01em] break-keep">
                {ev.title}
              </h3>
              {ev.summary ? <p className="text-steel line-clamp-1 text-sm">{ev.summary}</p> : null}
              {ev.period_label ? (
                <p className="text-stone mt-auto inline-flex items-center gap-1.5 pt-1 text-xs tabular-nums sm:text-[13px]">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{ev.period_label}</span>
                </p>
              ) : null}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function CommunityFaqAccordion({
  loading,
  items,
  openId,
  onToggle
}: {
  loading: boolean;
  items: FaqListItem[];
  openId: number | null;
  onToggle: (id: number) => void;
}) {
  if (loading) return <ListSkeleton rows={5} />;
  if (items.length === 0) return <EmptyState message="등록된 FAQ가 없습니다." icon={HelpCircle} />;

  return (
    <div className="space-y-4">
      <ul className="border-hairline divide-hairline-soft divide-y overflow-hidden rounded-2xl border">
        {items.map((faq) => {
          const open = openId === faq.id;
          const hasAnswer = Boolean(faq.answer?.trim());
          const rowClass =
            "hover:bg-surface-soft focus-visible:ring-ring/50 flex min-h-14 w-full items-start gap-3 px-4 py-4 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:px-5";
          return (
            <li key={faq.id} className="bg-background">
              {hasAnswer ? (
                <button
                  type="button"
                  onClick={() => onToggle(faq.id)}
                  className={rowClass}
                  aria-expanded={open}
                  aria-controls={`faq-answer-${faq.id}`}
                >
                  <span
                    className="text-ink mt-px w-4 shrink-0 text-[15px] font-bold"
                    aria-hidden="true"
                  >
                    Q
                  </span>
                  <span className="text-ink min-w-0 flex-1 text-[15px] leading-snug font-semibold break-keep">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`text-stone mt-0.5 h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <Link href={`/community/faq/${faq.id}`} className={rowClass}>
                  <span
                    className="text-ink mt-px w-4 shrink-0 text-[15px] font-bold"
                    aria-hidden="true"
                  >
                    Q
                  </span>
                  <span className="text-ink min-w-0 flex-1 text-[15px] leading-snug font-semibold break-keep">
                    {faq.question}
                  </span>
                  <ChevronRight className="text-stone mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                </Link>
              )}
              {hasAnswer && open ? (
                <div
                  id={`faq-answer-${faq.id}`}
                  className="bg-surface-soft px-4 pt-3 pb-4 text-sm leading-relaxed sm:px-5"
                >
                  <div className="flex gap-3">
                    <span
                      className="text-steel mt-px w-4 shrink-0 text-[15px] font-bold"
                      aria-hidden="true"
                    >
                      A
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-steel text-[15px] leading-relaxed break-keep whitespace-pre-wrap">
                        {faq.answer}
                      </div>
                      <Link
                        href={`/community/faq/${faq.id}`}
                        className="text-ink hover:text-steel mt-2 inline-flex min-h-11 items-center gap-0.5 text-sm font-semibold underline-offset-4 hover:underline"
                      >
                        자세히 보기
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="text-stone flex items-center justify-center gap-1.5 text-sm">
        <HelpCircle className="h-4 w-4" aria-hidden="true" />
        원하는 답변이 없나요? 게시판에 질문을 남겨 주세요.
      </p>
    </div>
  );
}
