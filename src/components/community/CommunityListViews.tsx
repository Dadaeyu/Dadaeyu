"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Eye,
  Heart,
  HelpCircle,
  MapPin,
  MessageCircle,
  PartyPopper,
  Pin,
  Route,
  type LucideIcon
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import { CommunityLevelBadge } from "@/components/community/CommunityLevelBadge";
import {
  formatCommunityDate,
  formatCommunityDateForSpeech,
  formatCommunityAuthorName,
  formatCommunityRelativeTime,
  buildCommunityMetaSpeech,
  getCommunityEventDday
} from "@/lib/community/format";
import { formatCommunityLevelForSpeech } from "@/lib/community/levels";
import { getTodayKstDate } from "@/lib/community/event-ui";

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
  /** 목록 API가 내려주면 본문 첫 줄 미리보기로 쓴다(없으면 생략). */
  preview?: string | null;
  /** 목록 API가 내려주면 행 오른쪽 64px 썸네일로 쓴다(없으면 생략). */
  thumbnail_url?: string | null;
  /** 글에 연결된 장소 이름(없거나 모르면 null) — 행에 장소 칩으로 보여준다. */
  place_name?: string | null;
  /** 연결된 장소의 대표 사진 — 글 사진이 없을 때 카드 표지로 쓴다. */
  place_image?: string | null;
  /** 글에 연결된 공개 코스 이름(없거나 모르면 null). */
  course_nm?: string | null;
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

// 게시판 이름별 분류 라벨 색 — 퀵메뉴 톤처럼 기존 brand/navy/gold/red 스케일만 쓴다.
const BOARD_TONES = [
  "text-brand-800 dark:text-brand-300",
  "text-navy-600 dark:text-navy-300",
  "text-gold-600 dark:text-gold-300",
  "text-red-600 dark:text-red-300"
] as const;

const BOARD_TONE_BY_NAME: Record<string, (typeof BOARD_TONES)[number]> = {
  후기: BOARD_TONES[0],
  팁: BOARD_TONES[1],
  질문: BOARD_TONES[2],
  자유: BOARD_TONES[3]
};

export function communityBoardToneClass(boardName: string): string {
  const known = BOARD_TONE_BY_NAME[boardName.trim()];
  if (known) return known;
  let hash = 0;
  for (const ch of boardName) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return BOARD_TONES[hash % BOARD_TONES.length];
}

const ROW_FOCUS =
  "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset";

function BoardListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="불러오는 중" className="surface-group overflow-hidden">
      <ul className="divide-hairline-soft divide-y" aria-hidden="true">
        {Array.from({ length: rows }).map((_, i) => (
          <li key={i} className="flex gap-3 px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="skeleton h-3 w-10" />
              <div className="skeleton mt-2 h-4 w-4/5" />
              <div className="skeleton mt-2 h-3.5 w-3/5" />
              <div className="skeleton mt-3 h-3 w-2/5" />
            </div>
            {i % 2 === 0 ? <div className="skeleton h-16 w-16 shrink-0 rounded-xl" /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RowListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="불러오는 중" className="surface-group overflow-hidden">
      <ul className="divide-hairline-soft divide-y" aria-hidden="true">
        {Array.from({ length: rows }).map((_, i) => (
          <li key={i} className="flex items-center gap-3 px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="skeleton h-4 w-3/4" />
              <div className="skeleton mt-2.5 h-3 w-20" />
            </div>
            <div className="skeleton h-4 w-4 rounded" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 커뮤니티 공통 빈/오류 상태 — 공용 EmptyState(다유·의미 아이콘)를 흰 그룹 카드 안에 둔다. */
export function CommunityEmptyState({
  title,
  description,
  visual = "mascot",
  action,
  tone = "default"
}: {
  title: string;
  description?: string;
  visual?: "mascot" | SymbolIconName;
  action?: React.ReactNode;
  tone?: "default" | "error";
}) {
  return (
    <div className="surface-group animate-rise">
      <EmptyState
        visual={visual}
        title={title}
        description={description}
        action={action}
        tone={tone}
      />
    </div>
  );
}

/** 이미지가 들어올 때 은은하게 나타나는 img — 캐시로 이미 로드된 경우도 바로 보인다. */
export function FadeInImage({ src, className = "" }: { src: string; className?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (ref.current?.complete) queueMicrotask(() => setLoaded(true));
  }, [src]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt=""
      loading="lazy"
      draggable={false}
      onLoad={() => setLoaded(true)}
      onError={() => setLoaded(true)}
      className={`transition-opacity duration-300 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"} ${className}`}
    />
  );
}

/** 글에 연결된 장소·코스 칩 — 행 전체가 링크라 칩 자체는 표시용(aria 는 행 라벨에 포함). */
export function LinkedPlaceChip({
  placeName,
  courseName,
  className = ""
}: {
  placeName?: string | null;
  courseName?: string | null;
  className?: string;
}) {
  if (!placeName && !courseName) return null;
  const chip =
    "bg-surface text-slate text-caption inline-flex min-w-0 max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold";
  return (
    <span className={`flex min-w-0 gap-1 overflow-hidden ${className}`}>
      {placeName ? (
        <span className={chip}>
          <MapPin className="text-accent h-3 w-3 shrink-0" strokeWidth={2.25} />
          <span className="truncate">{placeName}</span>
        </span>
      ) : null}
      {courseName ? (
        <span className={chip}>
          <Route className="text-navy-600 dark:text-navy-300 h-3 w-3 shrink-0" strokeWidth={2.25} />
          <span className="truncate">{courseName}</span>
        </span>
      ) : null}
    </span>
  );
}

function CountStat({ icon: Icon, value }: { icon: LucideIcon; value: number }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      <span className="tabular">{value}</span>
    </span>
  );
}

export function CommunityBoardList({
  loading,
  items,
  emptyTitle = "아직 게시글이 없어요",
  emptyDescription = "다녀온 곳의 후기나 궁금한 점을 먼저 남겨 보세요.",
  emptyAction
}: {
  loading: boolean;
  items: BoardListItem[];
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
}) {
  if (loading) return <BoardListSkeleton rows={5} />;
  if (items.length === 0) {
    return (
      <CommunityEmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
    );
  }

  return (
    <ul className="surface-group divide-hairline-soft divide-y overflow-hidden">
      {items.map((post, i) => {
        const author = formatCommunityAuthorName(post.writer_nm);
        const preview = post.preview?.replace(/\s+/g, " ").trim();
        return (
          <li
            key={post.id}
            className="animate-rise"
            style={{ "--stagger": Math.min(i, 7) } as React.CSSProperties}
          >
            <Link
              href={`/community/${post.id}`}
              aria-label={buildCommunityMetaSpeech({
                title: `${post.notice_yn ? "공지" : post.board_nm} 게시글, ${post.title}`,
                level: formatCommunityLevelForSpeech(post.writer_community_level),
                author,
                createdAt: post.created_at,
                extra: [
                  post.place_name ? `장소 ${post.place_name}` : "",
                  post.course_nm ? `코스 ${post.course_nm}` : "",
                  `조회 ${post.view_cnt}회`,
                  `즐겨찾기 ${post.like_cnt === 0 ? "영" : post.like_cnt}개`,
                  `댓글 ${post.comment_cnt}개`
                ]
              })}
              data-speakable="true"
              className={`pressable-row flex gap-3 px-5 py-4 ${ROW_FOCUS}`}
            >
              <div className="min-w-0 flex-1" aria-hidden="true">
                <div className="flex min-w-0 items-center gap-1.5">
                  {post.notice_yn ? (
                    <span className="bg-gold-50 text-gold-700 dark:bg-gold-900/40 dark:text-gold-200 text-caption inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold">
                      <Pin className="h-3 w-3" strokeWidth={2.25} />
                      공지
                    </span>
                  ) : (
                    <span
                      className={`text-caption shrink-0 font-semibold ${communityBoardToneClass(post.board_nm)}`}
                    >
                      {post.board_nm}
                    </span>
                  )}
                  <LinkedPlaceChip placeName={post.place_name} courseName={post.course_nm} />
                </div>
                <h3 className="text-ink text-subheading mt-1 line-clamp-2 [overflow-wrap:anywhere] break-keep">
                  {post.title}
                </h3>
                {preview ? (
                  <p className="text-steel text-body mt-0.5 line-clamp-1">{preview}</p>
                ) : null}
                <div className="text-stone text-label mt-2 flex min-w-0 items-center gap-1 font-normal">
                  <CommunityLevelBadge
                    level={post.writer_community_level}
                    size="sm"
                    showLabel={false}
                    className="mr-0.5 shrink-0"
                  />
                  <span className="text-steel min-w-0 truncate">{author}</span>
                  <span className="shrink-0">·</span>
                  <time className="tabular shrink-0" dateTime={post.created_at}>
                    {formatCommunityRelativeTime(post.created_at)}
                  </time>
                  <span className="shrink-0">·</span>
                  <span className="tabular shrink-0">조회 {post.view_cnt}</span>
                  {post.like_cnt > 0 || post.comment_cnt > 0 ? (
                    <span className="ml-auto flex shrink-0 items-center gap-2.5 pl-2">
                      {post.like_cnt > 0 ? <CountStat icon={Heart} value={post.like_cnt} /> : null}
                      {post.comment_cnt > 0 ? (
                        <CountStat icon={MessageCircle} value={post.comment_cnt} />
                      ) : null}
                    </span>
                  ) : null}
                </div>
              </div>
              {post.thumbnail_url ? (
                <span className="bg-surface h-[4.5rem] w-[4.5rem] shrink-0 self-center overflow-hidden rounded-xl">
                  <FadeInImage src={post.thumbnail_url} className="h-full w-full object-cover" />
                </span>
              ) : null}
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
  if (loading) return <RowListSkeleton rows={4} />;
  if (items.length === 0) {
    return <CommunityEmptyState title="등록된 공지가 없어요" visual="megaphone" />;
  }

  return (
    <ul className="surface-group divide-hairline-soft divide-y overflow-hidden">
      {items.map((notice, i) => (
        <li
          key={notice.id}
          className="animate-rise"
          style={{ "--stagger": Math.min(i, 7) } as React.CSSProperties}
        >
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
            className={`pressable-row flex min-h-[4.5rem] items-center gap-3 px-5 py-4 ${ROW_FOCUS}`}
          >
            <div className="min-w-0 flex-1" aria-hidden="true">
              {notice.pinned ? (
                <span className="bg-accent-soft text-accent-soft-foreground text-caption mb-1.5 inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold">
                  <Pin className="h-3 w-3" strokeWidth={2.25} />
                  필독
                </span>
              ) : null}
              <h3 className="text-ink text-subheading line-clamp-2 break-keep">{notice.title}</h3>
              <p className="text-stone text-label tabular mt-1 font-normal">
                {formatCommunityDate(notice.published_at)}
              </p>
            </div>
            <ChevronRight className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const DDAY_BADGE_CLASS = {
  ongoing: "bg-accent text-accent-foreground",
  upcoming: "bg-navy-600 text-fixed-white",
  ended: "bg-charcoal/75 text-fixed-white"
} as const;

export function CommunityEventDdayBadge({
  periodLabel,
  fallbackLabel,
  fallbackColor,
  className = ""
}: {
  periodLabel: string;
  fallbackLabel?: string;
  fallbackColor?: string;
  className?: string;
}) {
  const dday = getCommunityEventDday(periodLabel, getTodayKstDate());
  if (dday.state === "none") {
    if (!fallbackLabel) return null;
    return (
      <span
        className={`text-caption inline-flex items-center rounded-md px-2 py-1 font-bold whitespace-nowrap ${fallbackColor || "bg-brand-100 text-brand-800"} ${className}`}
      >
        {fallbackLabel}
      </span>
    );
  }
  return (
    <span
      className={`text-caption tabular inline-flex items-center rounded-md px-2 py-1 font-bold whitespace-nowrap ${DDAY_BADGE_CLASS[dday.state]} ${className}`}
      aria-label={dday.speech}
    >
      {dday.label}
    </span>
  );
}

export function CommunityEventCover({
  coverImageUrl,
  coverGradient,
  dimmed = false,
  compact = false,
  className = ""
}: {
  coverImageUrl: string | null | undefined;
  coverGradient: string;
  dimmed?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${coverGradient || "from-brand-700 to-navy-800"} ${dimmed ? "grayscale-[60%]" : ""} ${className}`}
    >
      {coverImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span
          className="text-fixed-white/90 absolute inset-0 grid place-items-center"
          aria-hidden="true"
        >
          {compact ? (
            <PartyPopper className="h-6 w-6" strokeWidth={2} />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <PartyPopper className="h-8 w-8" strokeWidth={2} />
            </span>
          )}
        </span>
      )}
    </div>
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
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="surface-group overflow-hidden" aria-hidden="true">
            <div className="skeleton aspect-[16/9] rounded-none" />
            <div className="space-y-2 p-5">
              <div className="skeleton h-4 w-3/4" />
              <div className="skeleton h-3.5 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <CommunityEmptyState
        title="진행 중인 이벤트가 없어요"
        description="새 이벤트가 열리면 이곳에서 가장 먼저 알려 드릴게요."
        visual="party"
      />
    );
  }

  const today = getTodayKstDate();
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((ev, i) => {
        const ended = getCommunityEventDday(ev.period_label, today).state === "ended";
        return (
          <li
            key={ev.id}
            className="animate-rise min-w-0"
            style={{ "--stagger": Math.min(i, 7) } as React.CSSProperties}
          >
            <Link
              href={`/community/event/${ev.id}`}
              className="surface-group pressable focus-visible:ring-ring flex h-full flex-col overflow-hidden focus-visible:ring-2 focus-visible:outline-none"
            >
              <div className="relative">
                <CommunityEventCover
                  coverImageUrl={ev.cover_image_url}
                  coverGradient={ev.cover_gradient}
                  dimmed={ended}
                  className="aspect-[2/1] sm:aspect-[16/9]"
                />
                <CommunityEventDdayBadge
                  periodLabel={ev.period_label}
                  fallbackLabel={ev.badge_label}
                  fallbackColor={ev.badge_color}
                  className="absolute top-3 left-3"
                />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3
                  className={`text-subheading line-clamp-2 break-keep ${ended ? "text-steel" : "text-ink"}`}
                >
                  {ev.title}
                </h3>
                {ev.summary ? (
                  <p className="text-steel text-label mt-1 line-clamp-2 font-normal break-keep">
                    {ev.summary}
                  </p>
                ) : null}
                {ev.period_label ? (
                  <p className="text-stone text-label tabular mt-auto inline-flex items-center gap-1.5 pt-3 font-normal">
                    <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{ev.period_label}</span>
                  </p>
                ) : null}
              </div>
            </Link>
          </li>
        );
      })}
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
  if (loading) return <RowListSkeleton rows={5} />;
  if (items.length === 0) {
    return (
      <CommunityEmptyState
        title="등록된 질문이 없어요"
        description="궁금한 점은 게시판 질문으로 남겨 주세요."
        visual="chat"
      />
    );
  }

  return (
    <div className="space-y-3">
      <ul className="surface-group divide-hairline-soft divide-y overflow-hidden">
        {items.map((faq, i) => {
          const open = openId === faq.id;
          const hasAnswer = Boolean(faq.answer?.trim());
          const rowClass = `pressable-row flex min-h-14 w-full items-start gap-3 px-5 py-4 text-left ${ROW_FOCUS}`;
          const qMark = (
            <span className="text-accent text-subheading w-5 shrink-0 font-bold" aria-hidden="true">
              Q
            </span>
          );
          return (
            <li
              key={faq.id}
              className="animate-rise"
              style={{ "--stagger": Math.min(i, 7) } as React.CSSProperties}
            >
              {hasAnswer ? (
                <button
                  type="button"
                  onClick={() => onToggle(faq.id)}
                  className={rowClass}
                  aria-expanded={open}
                  aria-controls={`faq-answer-${faq.id}`}
                >
                  {qMark}
                  <span className="text-ink text-subheading min-w-0 flex-1 break-keep">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`text-mute mt-0.5 h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <Link href={`/community/faq/${faq.id}`} className={rowClass}>
                  {qMark}
                  <span className="text-ink text-subheading min-w-0 flex-1 break-keep">
                    {faq.question}
                  </span>
                  <ChevronRight className="text-mute mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                </Link>
              )}
              {hasAnswer && open ? (
                <div id={`faq-answer-${faq.id}`} className="px-5 pb-4">
                  <div className="bg-surface flex gap-3 rounded-2xl p-4">
                    <span
                      className="text-steel text-subheading w-5 shrink-0 font-bold"
                      aria-hidden="true"
                    >
                      A
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-slate text-body break-keep whitespace-pre-wrap">
                        {faq.answer}
                      </div>
                      <Link
                        href={`/community/faq/${faq.id}`}
                        className="text-accent text-label mt-1 -mb-2 inline-flex min-h-11 items-center gap-0.5 font-semibold"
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
      <p className="text-stone text-label flex items-center justify-center gap-1.5 py-2 font-normal">
        <HelpCircle className="h-4 w-4" aria-hidden="true" />
        원하는 답변이 없으면 게시판에 질문을 남겨 주세요.
      </p>
    </div>
  );
}

// ── 커뮤니티 홈 상단: 소식 띠 · 많이 본 장소 후기 ─────────────────────

const STRIP_SCROLLER =
  "scroll-row -mx-4 gap-2.5 scroll-px-4 px-4 md:mx-0 md:scroll-px-0 md:px-0 lg:flex-col lg:overflow-visible";

/** 필독 공지 + 진행 중·예정 이벤트를 가로로 넘기는 소식 띠. 둘 다 없으면 그리지 않는다. */
export function CommunityNewsStrip({
  notices,
  events,
  onMore
}: {
  notices: NoticeListItem[];
  events: EventListItem[];
  onMore: () => void;
}) {
  if (notices.length === 0 && events.length === 0) return null;
  const card =
    "surface-group pressable focus-visible:ring-ring flex h-full w-[16.5rem] items-center gap-3 p-4 focus-visible:ring-2 focus-visible:outline-none lg:w-full lg:hover:bg-elevated-pressed";
  let index = 0;
  return (
    <section aria-label="지금 확인할 소식">
      <ul className={STRIP_SCROLLER}>
        {notices.map((notice) => (
          <li
            key={`n-${notice.id}`}
            className="animate-rise shrink-0"
            style={{ "--stagger": index++ } as React.CSSProperties}
          >
            <Link
              href={`/community/notice/${notice.id}`}
              aria-label={`필독 공지, ${notice.title}, ${formatCommunityDateForSpeech(notice.published_at)}`}
              data-speakable="true"
              className={card}
            >
              <span className="bg-surface flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                <SymbolIcon name="megaphone" size={32} />
              </span>
              <span className="min-w-0 flex-1" aria-hidden="true">
                <span className="text-accent text-caption font-bold">필독 공지</span>
                <span className="text-ink text-label mt-0.5 line-clamp-2 font-semibold break-keep">
                  {notice.title}
                </span>
              </span>
            </Link>
          </li>
        ))}
        {events.map((ev) => (
          <li
            key={`e-${ev.id}`}
            className="animate-rise shrink-0"
            style={{ "--stagger": index++ } as React.CSSProperties}
          >
            <Link
              href={`/community/event/${ev.id}`}
              aria-label={`이벤트, ${ev.title}${ev.period_label ? `, 기간 ${ev.period_label}` : ""}`}
              data-speakable="true"
              className={card}
            >
              <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl">
                <CommunityEventCover
                  coverImageUrl={ev.cover_image_url}
                  coverGradient={ev.cover_gradient}
                  compact
                  className="h-full w-full"
                />
              </span>
              <span className="min-w-0 flex-1" aria-hidden="true">
                <CommunityEventDdayBadge
                  periodLabel={ev.period_label}
                  className="!px-1.5 !py-0.5"
                />
                <span className="text-ink text-label mt-1 line-clamp-2 font-semibold break-keep">
                  {ev.title}
                </span>
              </span>
            </Link>
          </li>
        ))}
        <li className="shrink-0">
          <button
            type="button"
            onClick={onMore}
            className="surface-group pressable text-steel text-label focus-visible:ring-ring hover:text-ink flex h-full min-h-20 w-24 flex-col items-center justify-center gap-1.5 font-semibold focus-visible:ring-2 focus-visible:outline-none lg:min-h-12 lg:w-full lg:flex-row-reverse"
          >
            <span className="bg-surface text-ink flex h-9 w-9 items-center justify-center rounded-full lg:h-6 lg:w-6 lg:bg-transparent">
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </span>
            전체 공지
          </button>
        </li>
      </ul>
    </section>
  );
}

/** "지금 많이 본 장소 후기" — 장소가 연결된 최근 글을 조회수 순으로 넘겨 본다. */
export function CommunityPopularPlaceReviews({
  loading,
  items,
  onMore
}: {
  loading: boolean;
  items: BoardListItem[];
  onMore?: () => void;
}) {
  if (!loading && items.length < 2) return null;
  return (
    <section
      aria-labelledby="community-popular-title"
      aria-busy={loading}
      className="surface-group animate-rise py-5"
    >
      <h2
        id="community-popular-title"
        className="text-ink text-heading flex items-center gap-1.5 px-5 break-keep"
      >
        <SymbolIcon name="fire" size={24} />
        지금 많이 본 장소 후기
      </h2>
      {loading ? (
        <div
          role="status"
          aria-label="불러오는 중"
          className="scroll-row mt-4 gap-3 px-5 lg:grid lg:grid-cols-2 lg:overflow-visible"
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-36 shrink-0 lg:w-auto" aria-hidden="true">
              <div className="skeleton aspect-[4/3] w-full rounded-2xl" />
              <div className="skeleton mt-2.5 h-3 w-16" />
              <div className="skeleton mt-2 h-4 w-28" />
            </div>
          ))}
        </div>
      ) : (
        <ul className="scroll-row mt-4 scroll-px-5 gap-3 px-5 pb-0.5 lg:grid lg:grid-cols-2 lg:overflow-visible">
          {items.map((post, i) => (
            <li
              key={post.id}
              className={`animate-rise w-36 shrink-0 lg:w-auto ${i >= 4 ? "lg:hidden" : ""}`}
              style={{ "--stagger": Math.min(i, 7) } as React.CSSProperties}
            >
              <Link
                href={`/community/${post.id}`}
                aria-label={`${post.place_name ?? ""} 후기, ${post.title}, 조회 ${post.view_cnt}회`}
                data-speakable="true"
                className="pressable focus-visible:ring-ring block rounded-2xl focus-visible:ring-2 focus-visible:outline-none"
              >
                <span
                  className="bg-surface relative block aspect-[4/3] w-full overflow-hidden rounded-2xl"
                  aria-hidden="true"
                >
                  {post.thumbnail_url || post.place_image ? (
                    <FadeInImage
                      src={(post.thumbnail_url || post.place_image)!}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="bg-brand-50 dark:bg-brand-900/30 flex h-full w-full items-center justify-center">
                      <SymbolIcon name="pin" size={44} />
                    </span>
                  )}
                  <span className="bg-charcoal/70 text-fixed-white text-caption tabular absolute bottom-2 left-2 inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold">
                    <Eye className="h-3 w-3" strokeWidth={2.25} />
                    {post.view_cnt}
                  </span>
                </span>
                <span className="mt-2 block min-w-0" aria-hidden="true">
                  <span className="text-accent text-caption flex min-w-0 items-center gap-0.5 font-bold">
                    <MapPin className="h-3 w-3 shrink-0" strokeWidth={2.5} />
                    <span className="truncate">{post.place_name}</span>
                  </span>
                  <span className="text-ink text-label mt-0.5 line-clamp-2 font-semibold break-keep">
                    {post.title}
                  </span>
                </span>
              </Link>
            </li>
          ))}
          {onMore ? (
            <li className="w-24 shrink-0 lg:col-span-2 lg:w-auto">
              <button
                type="button"
                onClick={onMore}
                className="bg-surface pressable text-steel text-label focus-visible:ring-ring hover:text-ink flex aspect-[3/4] w-full flex-col items-center justify-center gap-1.5 rounded-2xl font-semibold focus-visible:ring-2 focus-visible:outline-none lg:aspect-auto lg:min-h-12 lg:flex-row-reverse"
              >
                <span className="bg-elevated text-ink flex h-9 w-9 items-center justify-center rounded-full lg:h-6 lg:w-6 lg:bg-transparent">
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </span>
                후기 더 보기
              </button>
            </li>
          ) : null}
        </ul>
      )}
    </section>
  );
}

/** 게시판 분류 칩의 의미 아이콘 — 이름으로 고르고, 모르는 게시판은 메모로. */
const BOARD_ICON_BY_NAME: Record<string, SymbolIconName> = {
  전체: "sparkles",
  후기: "memo",
  팁: "bulb",
  질문: "chat",
  자유: "megaphone",
  공지: "megaphone",
  이벤트: "party"
};

export function communityBoardIcon(boardName: string): SymbolIconName {
  return BOARD_ICON_BY_NAME[boardName.trim()] ?? "memo";
}
