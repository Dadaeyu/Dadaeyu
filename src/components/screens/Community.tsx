"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Heart,
  MessageCircle,
  ArrowLeft,
  Image as ImageIcon,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Route,
  Search,
  Star,
  Pencil,
  Trash2,
  Paperclip,
  Download,
  Flag,
  Share2
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";
import { Select } from "@/components/ui/Select";
import { useConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  formatCommunityDate,
  formatCommunityDateTime,
  formatCommunityAuthorName,
  buildCommunityMetaSpeech
} from "@/lib/community/format";
import { formatCommunityLevelForSpeech } from "@/lib/community/levels";
import {
  COMMUNITY_ATTACHMENT_ACCEPT,
  COMMUNITY_ATTACHMENT_FORMAT_LABEL,
  COMMUNITY_ATTACHMENT_MAX_SIZE_LABEL,
  pickAttachableFiles
} from "@/lib/community/attachments";
import { COMMUNITY_DEFAULT_PAGE_SIZE, COMMUNITY_PAGE_SIZES } from "@/lib/pagination";
import { ListPagination } from "@/components/community/ListPagination";
import { useOptionalAuth } from "@/context/AuthContext";
import { requireLoginOrRedirect } from "@/lib/auth/require-login-redirect";
import { buildCourseHrefFromCommunityPost } from "@/lib/navigation/returnPath";
import { CommunityLevelBadge } from "@/components/community/CommunityLevelBadge";
import {
  CommunityBoardList,
  CommunityEventGrid,
  CommunityFaqAccordion,
  CommunityNoticeList
} from "@/components/community/CommunityListViews";
import { ReportReasonDialog } from "@/components/community/ReportReasonDialog";

type CommunityNoticeItem = {
  id: number;
  title: string;
  pinned: boolean;
  published_at: string;
};

type CommunityEventItem = {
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

type CommunityFaqItem = {
  id: number;
  question: string;
  answer?: string;
};

type CommunityBoard = {
  board_id: number;
  board_nm: string;
  rating_yn: boolean;
  allow_image: boolean;
  allow_file: boolean;
  max_upload_count: number;
};

type AttachedFile = { url: string; name: string; size?: number | null };

// 글쓰기 화면의 장소 첨부용 최소 검색 결과 (이름 + 사진만 사용)
type SearchPlaceLite = { id: string; name: string; image: string };

// tb_place 이름 검색(디바운스) — 지도 검색의 복잡한 필터/카카오 병합 없이 이름+사진 목록만 보여준다.
function usePlaceQuickSearch() {
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<SearchPlaceLite[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!keyword.trim()) {
      queueMicrotask(() => setResults([]));
      return;
    }
    let cancelled = false;
    queueMicrotask(() => setLoading(true));
    const t = setTimeout(() => {
      fetch(`/api/search?keyword=${encodeURIComponent(keyword.trim())}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((data) => {
          if (!cancelled) setResults(Array.isArray(data) ? data.slice(0, 20) : []);
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [keyword]);

  return { keyword, setKeyword, results, loading };
}

// 글쓰기 화면의 코스 첨부용 최소 검색 결과 (이름 + 내 코스/좋아요 여부)
type SearchCourseLite = { id: number; name: string; isMine: boolean; isLiked: boolean };

// tb_course 이름 검색(디바운스) — 공개(open_yn=Y)·삭제 안 됨 코스만 대상으로 한다.
// 검색어가 비어 있어도 호출한다 — 로그인 상태면 내 코스·좋아요한 코스를 미리 보여준다(미리보기).
function useCourseQuickSearch() {
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<SearchCourseLite[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => setLoading(true));
    const t = setTimeout(
      () => {
        fetch(`/api/courses/search?keyword=${encodeURIComponent(keyword.trim())}`)
          .then((r) => (r.ok ? r.json() : []))
          .then((data) => {
            if (!cancelled) setResults(Array.isArray(data) ? data.slice(0, 20) : []);
          })
          .catch(() => {
            if (!cancelled) setResults([]);
          })
          .finally(() => {
            if (!cancelled) setLoading(false);
          });
      },
      keyword.trim() ? 300 : 0
    );
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [keyword]);

  return { keyword, setKeyword, results, loading };
}

// 장소/코스 첨부에 각각 붙는 별점 위젯 — 같은 게시글 안에서도 장소 별점과 코스 별점을 따로 매긴다.
function StarRatingInput({
  label,
  value,
  onChange
}: {
  label: string;
  value: number | null;
  onChange: (next: number | null) => void;
}) {
  return (
    <div>
      <p className="text-steel text-xs font-semibold">{label}</p>
      <div className="-ml-1 flex">
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <button
            key={n}
            onClick={() => onChange(value === n ? null : n)}
            type="button"
            aria-label={`${label} ${n}점`}
            aria-pressed={value != null && n <= value}
            className="focus-visible:ring-ring/50 flex h-11 w-9 items-center justify-center rounded-lg focus-visible:ring-2 focus-visible:outline-none"
          >
            <Star
              className={`h-6 w-6 ${
                value != null && n <= value ? "fill-amber-400 text-amber-500" : "text-stone/50"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

type BoardPostItem = {
  id: number;
  board_id: number;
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

type MainTab = "board" | "notice" | "event" | "faq";

async function parseJsonError(res: Response, fallback: string): Promise<string> {
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  return json.error ?? `${fallback} (${res.status})`;
}

function CommunityContentError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="border-error/30 text-error flex flex-col gap-3 rounded-2xl border bg-red-50 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between dark:bg-red-950/20"
    >
      <p>{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry} className="min-h-11 shrink-0">
        다시 시도
      </Button>
    </div>
  );
}

function PageSizeSelect({
  value,
  onChange,
  disabled
}: {
  value: number;
  onChange: (size: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="shrink-0">
      <Select
        value={String(value)}
        disabled={disabled}
        onChange={(v) => onChange(Number(v))}
        ariaLabel="표시"
        className="bg-background text-ink h-11 min-h-11 w-auto rounded-xl px-3 text-sm whitespace-nowrap"
        options={COMMUNITY_PAGE_SIZES.map((n) => ({ value: String(n), label: `${n}개씩` }))}
      />
    </div>
  );
}

export default function Community() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const auth = useOptionalAuth();
  const { confirm: dialogConfirm, dialog: loginDialog } = useConfirmDialog();
  const id = typeof params.id === "string" ? params.id : undefined;
  const initialTab = searchParams.get("tab");
  const initialBoardId = searchParams.get("boardId");
  const [contentIdFilter, setContentIdFilter] = useState<string | null>(
    searchParams.get("contentId")
  );
  const [mainTab, setMainTab] = useState<MainTab>(() => {
    if (
      initialTab === "notice" ||
      initialTab === "event" ||
      initialTab === "faq" ||
      initialTab === "board"
    ) {
      return initialTab;
    }
    return "board";
  });

  const handleMainTabChange = useCallback(
    (key: string) => {
      const next = key as MainTab;
      setMainTab(next);
      const params = new URLSearchParams(searchParams.toString());
      if (next === "board") params.delete("tab");
      else params.set("tab", next);
      const qs = params.toString();
      router.replace(qs ? `/community?${qs}` : "/community", { scroll: false });
    },
    [router, searchParams]
  );
  const [filter, setFilter] = useState<string>(initialBoardId ?? "all");
  const [boards, setBoards] = useState<CommunityBoard[]>([]);
  const [boardPosts, setBoardPosts] = useState<BoardPostItem[]>([]);
  const [boardTotal, setBoardTotal] = useState(0);
  const [boardPage, setBoardPage] = useState(0);
  const [boardPageSize, setBoardPageSize] = useState(COMMUNITY_DEFAULT_PAGE_SIZE);
  const [boardQuery, setBoardQuery] = useState("");
  const [boardSearchInput, setBoardSearchInput] = useState("");
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);

  const [notices, setNotices] = useState<CommunityNoticeItem[]>([]);
  const [noticeTotal, setNoticeTotal] = useState(0);
  const [noticePage, setNoticePage] = useState(0);
  const [noticePageSize, setNoticePageSize] = useState(COMMUNITY_DEFAULT_PAGE_SIZE);
  const [noticeLoading, setNoticeLoading] = useState(false);
  const [noticeError, setNoticeError] = useState<string | null>(null);

  const [events, setEvents] = useState<CommunityEventItem[]>([]);
  const [eventTotal, setEventTotal] = useState(0);
  const [eventPage, setEventPage] = useState(0);
  const [eventPageSize, setEventPageSize] = useState(COMMUNITY_DEFAULT_PAGE_SIZE);
  const [eventLoading, setEventLoading] = useState(false);
  const [eventError, setEventError] = useState<string | null>(null);

  const [faqs, setFaqs] = useState<CommunityFaqItem[]>([]);
  const [faqTotal, setFaqTotal] = useState(0);
  const [faqPage, setFaqPage] = useState(0);
  const [faqPageSize, setFaqPageSize] = useState(COMMUNITY_DEFAULT_PAGE_SIZE);
  const [faqLoading, setFaqLoading] = useState(false);
  const [faqError, setFaqError] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<number | null>(null);

  const loadBoardPosts = useCallback(
    async (isCancelled: () => boolean) => {
      setBoardLoading(true);
      setBoardError(null);
      try {
        const params = new URLSearchParams();
        params.set("page", String(boardPage + 1));
        params.set("pageSize", String(boardPageSize));
        if (boardQuery.trim()) params.set("q", boardQuery.trim());
        if (filter !== "all") params.set("boardId", filter);
        if (contentIdFilter) params.set("contentId", contentIdFilter);

        const res = await fetch(`/api/community/board-posts?${params}`);
        if (!res.ok) {
          throw new Error(await parseJsonError(res, "게시글을 불러오지 못했습니다"));
        }
        const json = (await res.json()) as {
          items?: BoardPostItem[];
          total?: number;
        };
        if (isCancelled()) return;
        setBoardPosts(json.items ?? []);
        setBoardTotal(json.total ?? 0);
      } catch (e) {
        if (!isCancelled()) {
          setBoardError(e instanceof Error ? e.message : "게시글 로드 실패");
          setBoardPosts([]);
          setBoardTotal(0);
        }
      } finally {
        if (!isCancelled()) setBoardLoading(false);
      }
    },
    [boardPage, boardPageSize, boardQuery, filter, contentIdFilter]
  );

  const loadNotices = useCallback(
    async (isCancelled: () => boolean) => {
      setNoticeLoading(true);
      setNoticeError(null);
      try {
        const params = new URLSearchParams();
        params.set("page", String(noticePage + 1));
        params.set("pageSize", String(noticePageSize));
        const res = await fetch(`/api/community/notices?${params}`);
        if (!res.ok) {
          throw new Error(await parseJsonError(res, "공지사항을 불러오지 못했습니다"));
        }
        const json = (await res.json()) as {
          items?: CommunityNoticeItem[];
          total?: number;
        };
        if (isCancelled()) return;
        setNotices(json.items ?? []);
        setNoticeTotal(json.total ?? 0);
      } catch (e) {
        if (!isCancelled()) {
          setNoticeError(e instanceof Error ? e.message : "공지 로드 실패");
          setNotices([]);
          setNoticeTotal(0);
        }
      } finally {
        if (!isCancelled()) setNoticeLoading(false);
      }
    },
    [noticePage, noticePageSize]
  );

  const loadEvents = useCallback(
    async (isCancelled: () => boolean) => {
      setEventLoading(true);
      setEventError(null);
      try {
        const params = new URLSearchParams();
        params.set("page", String(eventPage + 1));
        params.set("pageSize", String(eventPageSize));
        const res = await fetch(`/api/community/events?${params}`);
        if (!res.ok) {
          throw new Error(await parseJsonError(res, "이벤트를 불러오지 못했습니다"));
        }
        const json = (await res.json()) as {
          items?: CommunityEventItem[];
          total?: number;
        };
        if (isCancelled()) return;
        setEvents(json.items ?? []);
        setEventTotal(json.total ?? 0);
      } catch (e) {
        if (!isCancelled()) {
          setEventError(e instanceof Error ? e.message : "이벤트 로드 실패");
          setEvents([]);
          setEventTotal(0);
        }
      } finally {
        if (!isCancelled()) setEventLoading(false);
      }
    },
    [eventPage, eventPageSize]
  );

  const loadFaqs = useCallback(
    async (isCancelled: () => boolean) => {
      setFaqLoading(true);
      setFaqError(null);
      try {
        const params = new URLSearchParams();
        params.set("page", String(faqPage + 1));
        params.set("pageSize", String(faqPageSize));
        const res = await fetch(`/api/community/faq?${params}`);
        if (!res.ok) {
          throw new Error(await parseJsonError(res, "FAQ를 불러오지 못했습니다"));
        }
        const json = (await res.json()) as {
          items?: CommunityFaqItem[];
          total?: number;
        };
        if (isCancelled()) return;
        setFaqs(json.items ?? []);
        setFaqTotal(json.total ?? 0);
      } catch (e) {
        if (!isCancelled()) {
          setFaqError(e instanceof Error ? e.message : "FAQ 로드 실패");
          setFaqs([]);
          setFaqTotal(0);
        }
      } finally {
        if (!isCancelled()) setFaqLoading(false);
      }
    },
    [faqPage, faqPageSize]
  );

  useEffect(() => {
    if (id) return;
    let cancelled = false;
    fetch("/api/community/boards")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled) setBoards((json as { boards?: CommunityBoard[] })?.boards ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (id) return;
    const t = setTimeout(() => {
      setBoardQuery(boardSearchInput);
      setBoardPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [boardSearchInput, id]);

  useEffect(() => {
    if (id || mainTab !== "board") return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadBoardPosts(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [id, mainTab, boardPage, boardPageSize, boardQuery, filter, contentIdFilter, loadBoardPosts]);

  useEffect(() => {
    if (id || mainTab !== "notice") return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadNotices(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [id, mainTab, noticePage, noticePageSize, loadNotices]);

  useEffect(() => {
    if (id || mainTab !== "event") return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadEvents(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [id, mainTab, eventPage, eventPageSize, loadEvents]);

  useEffect(() => {
    if (id || mainTab !== "faq") return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadFaqs(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [id, mainTab, faqPage, faqPageSize, loadFaqs]);

  if (id === "new") return <CommunityWrite />;
  if (id && /^\d+$/.test(id)) return <CommunityDetail id={id} />;

  const mainTabs: { key: MainTab; label: string }[] = [
    { key: "board", label: "게시판" },
    { key: "notice", label: "공지사항" },
    { key: "event", label: "이벤트" },
    { key: "faq", label: "FAQ" }
  ];

  return (
    <div className="space-y-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h1 className="text-ink text-[22px] leading-tight font-bold tracking-[-0.02em] break-keep">
          커뮤니티
        </h1>
        {mainTab === "board" && (
          <Button
            variant="accent"
            className="h-11 shrink-0 px-4 active:scale-[0.98]"
            onClick={async () => {
              const href = filter !== "all" ? `/community/new?board=${filter}` : "/community/new";
              if (!(await requireLoginOrRedirect(auth?.user, router, href, dialogConfirm))) {
                return;
              }
              router.push(href);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            글쓰기
          </Button>
        )}
      </div>

      <Tabs
        items={mainTabs}
        value={mainTab}
        onValueChange={handleMainTabChange}
        variant="segmented"
      />

      {mainTab === "board" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="text-stone pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={boardSearchInput}
                onChange={(e) => setBoardSearchInput(e.target.value)}
                placeholder="제목으로 검색"
                aria-label="제목으로 검색"
                className="border-hairline bg-surface-soft text-ink placeholder:text-stone focus-visible:border-ink/40 focus-visible:ring-ring/40 h-11 w-full rounded-xl border pr-3 pl-10 text-sm focus-visible:ring-2 focus-visible:outline-none"
              />
            </div>
            <PageSizeSelect
              value={boardPageSize}
              disabled={boardLoading}
              onChange={(size) => {
                setBoardPageSize(size);
                setBoardPage(0);
              }}
            />
          </div>

          <div
            role="group"
            aria-label="게시판 분류"
            className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
          >
            {[
              { key: "all", label: "전체" },
              ...boards.map((b) => ({ key: String(b.board_id), label: b.board_nm }))
            ].map((chip) => {
              const active = filter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setFilter(chip.key);
                    setBoardPage(0);
                  }}
                  className={`focus-visible:ring-ring/50 min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98] ${
                    active
                      ? "bg-accent text-accent-foreground border-transparent"
                      : "border-hairline text-steel hover:bg-surface bg-background"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {contentIdFilter && (
            <div className="bg-accent-soft text-ink flex items-center justify-between gap-2 rounded-xl py-1 pr-1 pl-3.5 text-sm font-medium">
              <span className="min-w-0 flex-1 truncate">선택한 장소의 게시글만 보는 중</span>
              <button
                type="button"
                onClick={() => {
                  setContentIdFilter(null);
                  setBoardPage(0);
                }}
                className="text-steel hover:text-ink inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-3 text-sm font-semibold"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                초기화
              </button>
            </div>
          )}

          {boardError && (
            <CommunityContentError
              message={boardError}
              onRetry={() => loadBoardPosts(() => false)}
            />
          )}

          {!boardError && <CommunityBoardList loading={boardLoading} items={boardPosts} />}

          <ListPagination
            page={boardPage}
            total={boardTotal}
            pageSize={boardPageSize}
            disabled={boardLoading}
            onChange={setBoardPage}
          />
        </div>
      )}

      {mainTab === "notice" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="sr-only">공지사항</h2>
            <p className="text-steel text-sm" aria-live="polite">
              {noticeLoading ? (
                "\u00a0"
              ) : (
                <>
                  전체 <span className="text-ink font-semibold tabular-nums">{noticeTotal}</span>개
                </>
              )}
            </p>
            <PageSizeSelect
              value={noticePageSize}
              disabled={noticeLoading}
              onChange={(size) => {
                setNoticePageSize(size);
                setNoticePage(0);
              }}
            />
          </div>
          {noticeError ? (
            <CommunityContentError message={noticeError} onRetry={() => loadNotices(() => false)} />
          ) : (
            <CommunityNoticeList loading={noticeLoading} items={notices} />
          )}
          <ListPagination
            page={noticePage}
            total={noticeTotal}
            pageSize={noticePageSize}
            disabled={noticeLoading}
            onChange={setNoticePage}
          />
        </div>
      )}

      {mainTab === "event" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="sr-only">이벤트</h2>
            <p className="text-steel text-sm" aria-live="polite">
              {eventLoading ? (
                "\u00a0"
              ) : (
                <>
                  전체 <span className="text-ink font-semibold tabular-nums">{eventTotal}</span>개
                </>
              )}
            </p>
            <PageSizeSelect
              value={eventPageSize}
              disabled={eventLoading}
              onChange={(size) => {
                setEventPageSize(size);
                setEventPage(0);
              }}
            />
          </div>
          {eventError ? (
            <CommunityContentError message={eventError} onRetry={() => loadEvents(() => false)} />
          ) : (
            <CommunityEventGrid loading={eventLoading} items={events} />
          )}
          <ListPagination
            page={eventPage}
            total={eventTotal}
            pageSize={eventPageSize}
            disabled={eventLoading}
            onChange={setEventPage}
          />
        </div>
      )}

      {mainTab === "faq" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="sr-only">FAQ</h2>
            <p className="text-steel text-sm" aria-live="polite">
              {faqLoading ? (
                "\u00a0"
              ) : (
                <>
                  전체 <span className="text-ink font-semibold tabular-nums">{faqTotal}</span>개
                </>
              )}
            </p>
            <PageSizeSelect
              value={faqPageSize}
              disabled={faqLoading}
              onChange={(size) => {
                setFaqPageSize(size);
                setFaqPage(0);
              }}
            />
          </div>
          {faqError ? (
            <CommunityContentError message={faqError} onRetry={() => loadFaqs(() => false)} />
          ) : (
            <CommunityFaqAccordion
              loading={faqLoading}
              items={faqs}
              openId={openFaqId}
              onToggle={(id) => setOpenFaqId((prev) => (prev === id ? null : id))}
            />
          )}
          <ListPagination
            page={faqPage}
            total={faqTotal}
            pageSize={faqPageSize}
            disabled={faqLoading}
            onChange={setFaqPage}
          />
        </div>
      )}
      {loginDialog}
    </div>
  );
}

// ── 글쓰기 화면 ──────────────────────────────────────────
function CommunityWrite() {
  const router = useRouter();
  const auth = useOptionalAuth();
  const { confirm: dialogConfirm, dialog: loginDialog } = useConfirmDialog();
  const searchParams = useSearchParams();
  const boardParam = searchParams.get("board");
  const editParam = searchParams.get("edit");
  const contentIdParam = searchParams.get("contentId");
  const isEditing = !!editParam && /^\d+$/.test(editParam);
  const [boards, setBoards] = useState<CommunityBoard[]>([]);
  const [boardId, setBoardId] = useState<number | null>(
    boardParam && /^\d+$/.test(boardParam) ? Number(boardParam) : null
  );
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [files, setFiles] = useState<AttachedFile[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedPlace, setSelectedPlace] = useState<SearchPlaceLite | null>(null);
  const [showPlacePicker, setShowPlacePicker] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<SearchCourseLite | null>(null);
  const [showCoursePicker, setShowCoursePicker] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [courseRating, setCourseRating] = useState<number | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(isEditing);
  const [editForbidden, setEditForbidden] = useState(false);
  const {
    keyword: placeKeyword,
    setKeyword: setPlaceKeyword,
    results: placeResults,
    loading: placeSearching
  } = usePlaceQuickSearch();
  const {
    keyword: courseKeyword,
    setKeyword: setCourseKeyword,
    results: courseResults,
    loading: courseSearching
  } = useCourseQuickSearch();
  const placePickerRef = useRef<HTMLDivElement>(null);
  const coursePickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showPlacePicker && !showCoursePicker) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (showPlacePicker && !placePickerRef.current?.contains(e.target as Node)) {
        setShowPlacePicker(false);
      }
      if (showCoursePicker && !coursePickerRef.current?.contains(e.target as Node)) {
        setShowCoursePicker(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [showPlacePicker, showCoursePicker]);

  useEffect(() => {
    fetch("/api/community/boards")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setBoards((json as { boards?: CommunityBoard[] })?.boards ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!contentIdParam || isEditing) return;
    fetch(`/api/search?id=${encodeURIComponent(contentIdParam)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        const found = Array.isArray(data) ? data[0] : null;
        if (found) setSelectedPlace({ id: found.id, name: found.name, image: found.image });
      })
      .catch(() => {});
  }, [contentIdParam, isEditing]);

  useEffect(() => {
    if (!isEditing) return;
    let cancelled = false;
    queueMicrotask(() => setLoadingEdit(true));
    fetch(`/api/community/board-posts/${editParam}`)
      .then(async (r) => ({
        ok: r.ok,
        json: (await r.json().catch(() => ({}))) as { post?: PostDetail; error?: string }
      }))
      .then(({ ok, json }) => {
        if (cancelled) return;
        if (!ok || !json.post) {
          setSubmitError(json.error ?? "게시글을 불러오지 못했습니다.");
          return;
        }
        if (!json.post.can_edit) {
          setEditForbidden(true);
          return;
        }
        setBoardId(json.post.board_id);
        setTitle(json.post.title);
        setContent(json.post.content);
        setRating(json.post.rating);
        setCourseRating(json.post.course_rating);
        setImages(json.post.images ?? []);
        setFiles(json.post.files ?? []);
        if (json.post.attached_place) {
          setSelectedPlace({
            id: String(json.post.attached_place.content_id),
            name: json.post.attached_place.name,
            image: json.post.attached_place.image
          });
        }
        if (json.post.attached_course) {
          setSelectedCourse({
            id: json.post.attached_course.course_id,
            name: json.post.attached_course.course_nm,
            isMine: false,
            isLiked: false
          });
        }
      })
      .catch(() => {
        if (!cancelled) setSubmitError("게시글을 불러오지 못했습니다.");
      })
      .finally(() => {
        if (!cancelled) setLoadingEdit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editParam, isEditing]);

  const selectedBoard = boards.find((b) => b.board_id === boardId);

  useEffect(() => {
    if (boards.length > 0 && !selectedBoard?.rating_yn) {
      queueMicrotask(() => {
        setRating(null);
        setCourseRating(null);
      });
    }
  }, [boards, selectedBoard]);

  // contentId/board/edit 같은 쿼리 파라미터가 로그인 후에도 살아남도록 next 경로에 그대로 담는다
  // (예: 장소 상세에서 "리뷰 쓰기" → 로그인 → 되돌아와도 장소/게시판 선택이 유지되게).
  const writeNextPath = searchParams.toString()
    ? `/community/new?${searchParams.toString()}`
    : "/community/new";

  // 화면 진입 시 1회만 검사한다 — deps에 auth?.user가 있어 검사를 안 막으면, 글 쓰던 중
  // (다른 곳에서) 로그아웃해도 auth.user가 바뀔 때마다 다시 실행돼 로그인 확인창이 또 뜬다.
  const loginCheckedRef = useRef(false);
  useEffect(() => {
    if (auth?.loading || loginCheckedRef.current) return;
    loginCheckedRef.current = true;
    void requireLoginOrRedirect(auth?.user, router, writeNextPath, dialogConfirm);
  }, [auth?.loading, auth?.user, router, dialogConfirm, writeNextPath]);

  const handleSubmit = async () => {
    if (!boardId || !title.trim() || !content.trim()) return;
    if (!(await requireLoginOrRedirect(auth?.user, router, writeNextPath, dialogConfirm))) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        title: title.trim(),
        content: content.trim(),
        content_id: selectedPlace ? selectedPlace.id : null,
        course_id: selectedCourse ? selectedCourse.id : null,
        rating: selectedBoard?.rating_yn && selectedPlace ? rating : null,
        course_rating: selectedBoard?.rating_yn && selectedCourse ? courseRating : null,
        images: selectedBoard?.allow_image ? images : [],
        files: selectedBoard?.allow_file ? files : []
      };
      const res = await fetch(
        isEditing ? `/api/community/board-posts/${editParam}` : "/api/community/board-posts",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(isEditing ? payload : { board_id: boardId, ...payload })
        }
      );
      const json = (await res.json().catch(() => ({}))) as {
        post?: { id: number };
        error?: string;
      };
      if (!res.ok)
        throw new Error(
          json.error ?? (isEditing ? "수정에 실패했습니다." : "등록에 실패했습니다.")
        );
      router.replace(
        isEditing
          ? `/community/${editParam}`
          : json.post?.id
            ? `/community/${json.post.id}`
            : "/community"
      );
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "저장 실패");
    } finally {
      setSubmitting(false);
    }
  };

  const maxAttachments = selectedBoard?.max_upload_count ?? 0;
  const attachmentCount = images.length + files.length;
  const attachmentHelpText = `${COMMUNITY_ATTACHMENT_FORMAT_LABEL} 이미지, 1개당 최대 ${COMMUNITY_ATTACHMENT_MAX_SIZE_LABEL}, 사진·이미지 합쳐 최대 ${maxAttachments}개`;

  const uploadAttachment = async (file: File): Promise<AttachedFile> => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/community/upload", { method: "POST", body: form });
    const json = (await res.json().catch(() => ({}))) as {
      url?: string;
      name?: string;
      size?: number;
      error?: string;
    };
    if (!res.ok || !json.url) throw new Error(json.error ?? "업로드에 실패했습니다.");
    return { url: json.url, name: json.name ?? file.name, size: json.size ?? file.size };
  };

  const handleImageFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachError(null);
    const { accepted, error: pickError } = pickAttachableFiles(
      Array.from(fileList),
      Math.max(0, maxAttachments - attachmentCount),
      maxAttachments
    );
    if (pickError) setAttachError(pickError);
    const selected = accepted;
    if (selected.length === 0) return;
    setUploadingImage(true);
    try {
      for (const file of selected) {
        const uploaded = await uploadAttachment(file);
        setImages((prev) => [...prev, uploaded.url]);
      }
    } catch (e) {
      setAttachError(e instanceof Error ? e.message : "업로드 실패");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleFileFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachError(null);
    const { accepted, error: pickError } = pickAttachableFiles(
      Array.from(fileList),
      Math.max(0, maxAttachments - attachmentCount),
      maxAttachments
    );
    if (pickError) setAttachError(pickError);
    const selected = accepted;
    if (selected.length === 0) return;
    setUploadingFile(true);
    try {
      for (const file of selected) {
        const uploaded = await uploadAttachment(file);
        setFiles((prev) => [...prev, uploaded]);
      }
    } catch (e) {
      setAttachError(e instanceof Error ? e.message : "업로드 실패");
    } finally {
      setUploadingFile(false);
    }
  };

  const canSubmit = !!boardId && !!title.trim() && !!content.trim();

  // 지도의 "리뷰 쓰기"로 들어오면 쿼리에 장소 contentId 가 담긴다. 이때 뒤로가기는
  // 커뮤니티가 아니라 그 장소가 열린 지도로 돌려보낸다.
  const goBack = () => {
    if (contentIdParam && !isEditing) {
      router.push(`/map?contentId=${encodeURIComponent(contentIdParam)}`);
      return;
    }
    router.push("/community");
  };

  if (editForbidden) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => router.push("/community")}>
          <ArrowLeft className="h-4 w-4" />
          목록으로
        </Button>
        <CommunityContentError
          message="본인 글만 수정할 수 있습니다."
          onRetry={() => router.push("/community")}
        />
      </div>
    );
  }

  if (loadingEdit) {
    return (
      <div role="status" aria-label="불러오는 중" className="animate-pulse space-y-6">
        <div className="bg-surface h-11 w-40 rounded-xl" />
        <div className="bg-surface h-12 w-full rounded-xl" />
        <div className="bg-surface h-56 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="-ml-2 flex min-h-11 items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="min-h-11 min-w-11"
          onClick={goBack}
          aria-label="뒤로"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-ink min-w-0 flex-1 text-[22px] leading-tight font-bold tracking-[-0.02em]">
          {isEditing ? "게시글 수정" : "글쓰기"}
        </h1>
        <Button
          variant="accent"
          className="hidden px-5 sm:inline-flex"
          onClick={handleSubmit}
          disabled={!canSubmit || submitting}
        >
          {submitting ? "저장 중…" : isEditing ? "수정 완료" : "등록"}
        </Button>
      </div>

      {submitError && (
        <div
          role="alert"
          className="border-error/30 text-error rounded-xl border bg-red-50 px-4 py-3 text-sm dark:bg-red-950/20"
        >
          {submitError}
        </div>
      )}

      {/* 게시판 선택 */}
      <div>
        <p className="text-ink mb-2 text-sm font-semibold">게시판</p>
        {selectedBoard ? (
          isEditing ? (
            <span className="bg-accent-soft text-accent-soft-foreground inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold">
              {selectedBoard.board_nm}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setBoardId(null)}
              aria-label={`게시판 ${selectedBoard.board_nm} 선택됨, 다시 고르기`}
              className="bg-accent-soft text-accent-soft-foreground focus-visible:ring-ring/50 inline-flex min-h-11 items-center gap-1.5 rounded-full pr-3 pl-4 text-sm font-semibold transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none"
            >
              {selectedBoard.board_nm}
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          )
        ) : (
          <div className="flex flex-wrap gap-2">
            {boards.length === 0 && (
              <div role="status" aria-label="게시판 불러오는 중" className="flex gap-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="bg-surface h-11 w-16 animate-pulse rounded-full" />
                ))}
              </div>
            )}
            {boards.map((b) => (
              <button
                key={b.board_id}
                type="button"
                onClick={() => setBoardId(b.board_id)}
                aria-pressed={boardId === b.board_id}
                className={`focus-visible:ring-ring/50 min-h-11 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98] ${
                  boardId === b.board_id
                    ? "bg-accent text-accent-foreground border-transparent"
                    : "border-hairline bg-background text-steel hover:bg-surface"
                }`}
              >
                {b.board_nm}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 제목 */}
      <div>
        <p className="text-ink mb-2 text-sm font-semibold">제목</p>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="제목을 입력해주세요"
          aria-label="제목을 입력해주세요"
          maxLength={50}
          className="border-hairline bg-background text-ink placeholder:text-stone focus-visible:border-ink/40 focus-visible:ring-ring/40 h-12 w-full rounded-xl border px-4 text-base font-medium focus-visible:ring-2 focus-visible:outline-none"
        />
        <p className="text-stone mt-1.5 text-right text-xs tabular-nums">{title.length}/50</p>
      </div>

      {/* 내용 */}
      <div>
        <p className="text-ink mb-2 text-sm font-semibold">내용</p>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="여행 후기, 팁, 질문 등 자유롭게 작성해주세요"
          aria-label="여행 후기, 팁, 질문 등 자유롭게 작성해주세요"
          rows={10}
          className="border-hairline bg-background text-ink placeholder:text-stone focus-visible:border-ink/40 focus-visible:ring-ring/40 min-h-56 w-full resize-y rounded-xl border px-4 py-3 text-[15px] leading-7 focus-visible:ring-2 focus-visible:outline-none"
        />
        <p className="text-stone mt-1.5 text-right text-xs tabular-nums">{content.length}자</p>
      </div>

      {attachError && (
        <div
          role="alert"
          className="border-error/30 text-error rounded-xl border bg-red-50 px-4 py-3 text-sm dark:bg-red-950/20"
        >
          {attachError}
        </div>
      )}

      {/* 이미지 첨부 */}
      {selectedBoard?.allow_image && (
        <div>
          <p className="text-ink mb-1 text-sm font-semibold">
            사진 첨부 <span className="text-stone font-normal">(선택)</span>
          </p>
          <p id="community-attach-image-help" className="text-stone mb-2 text-xs">
            {attachmentHelpText}
          </p>
          <div className="flex flex-wrap gap-2">
            {images.map((img, i) => (
              <div
                key={img}
                className="bg-surface border-hairline-soft relative h-20 w-20 overflow-hidden rounded-xl border"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-0 right-0 flex h-11 w-11 items-start justify-end p-1"
                  aria-label={`${i + 1}번째 사진 삭제`}
                >
                  <span className="bg-charcoal/75 flex h-6 w-6 items-center justify-center rounded-full">
                    <X className="text-fixed-white h-3.5 w-3.5" />
                  </span>
                </button>
              </div>
            ))}
            {attachmentCount < maxAttachments && (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={uploadingImage}
                aria-label={
                  uploadingImage
                    ? "사진 업로드 중"
                    : `사진 추가, ${attachmentCount}/${maxAttachments}개 첨부됨`
                }
                aria-describedby="community-attach-image-help"
                className="hover:border-stone hover:text-steel border-hairline text-stone bg-surface-soft focus-visible:ring-ring/50 flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
              >
                <ImageIcon className="h-5 w-5" />
                <span className="text-xs tabular-nums">
                  {uploadingImage ? "업로드 중…" : `${attachmentCount}/${maxAttachments}`}
                </span>
              </button>
            )}
            <input
              ref={imageInputRef}
              type="file"
              accept={COMMUNITY_ATTACHMENT_ACCEPT}
              multiple
              hidden
              onChange={(e) => {
                handleImageFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      )}

      {/* 파일 첨부 */}
      {selectedBoard?.allow_file && (
        <div>
          <p id="community-attach-file-label" className="text-ink mb-1 text-sm font-semibold">
            이미지 첨부 <span className="text-stone font-normal">(선택)</span>
          </p>
          <p id="community-attach-file-help" className="text-stone mb-2 text-xs">
            {attachmentHelpText}
          </p>
          <div className="space-y-2">
            {files.map((f, i) => (
              <div
                key={f.url}
                className="border-hairline flex items-center gap-2 rounded-xl border py-0.5 pr-0.5 pl-3 text-sm"
              >
                <ImageIcon className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-ink min-w-0 flex-1 truncate">{f.name}</span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                  aria-label={`${f.name} 첨부 해제`}
                  className="text-stone hover:text-ink flex min-h-11 min-w-11 items-center justify-center"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            {attachmentCount < maxAttachments && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
                aria-describedby="community-attach-file-help"
                className="hover:border-stone hover:text-steel border-hairline text-steel bg-surface-soft focus-visible:ring-ring/50 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
              >
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                {uploadingFile
                  ? "업로드 중…"
                  : `이미지 추가 (${attachmentCount}/${maxAttachments})`}
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept={COMMUNITY_ATTACHMENT_ACCEPT}
              multiple
              hidden
              onChange={(e) => {
                handleFileFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      )}

      {/* 장소 첨부 */}
      <div>
        <p className="text-ink mb-2 text-sm font-semibold">
          장소 첨부 <span className="text-stone font-normal">(선택)</span>
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {selectedPlace ? (
            <span className="border-hairline bg-surface-soft inline-flex max-w-full items-center gap-2 rounded-xl border py-0.5 pr-0.5 pl-1.5 text-sm">
              {selectedPlace.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedPlace.image}
                  alt=""
                  className="bg-surface h-9 w-9 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="bg-surface flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
                  <MapPin className="text-steel h-4 w-4" aria-hidden="true" />
                </span>
              )}
              <span className="text-ink min-w-0 truncate font-medium">{selectedPlace.name}</span>
              <button
                onClick={() => setSelectedPlace(null)}
                aria-label="장소 첨부 해제"
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center"
              >
                <X className="text-stone hover:text-ink h-4 w-4" />
              </button>
            </span>
          ) : (
            <div ref={placePickerRef} className="relative">
              <button
                onClick={() => setShowPlacePicker((v) => !v)}
                type="button"
                className="border-hairline text-steel hover:bg-surface-soft focus-visible:ring-ring/50 flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <MapPin className="h-4 w-4" />
                장소 추가
              </button>
              {showPlacePicker && (
                <div className="border-hairline bg-background absolute bottom-full left-0 z-20 mb-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border shadow-lg">
                  <div className="border-hairline-soft border-b p-2">
                    <input
                      autoFocus
                      value={placeKeyword}
                      onChange={(e) => setPlaceKeyword(e.target.value)}
                      placeholder="장소 이름 검색"
                      className="border-hairline bg-surface-soft text-ink placeholder:text-stone focus-visible:ring-ring/40 h-11 w-full rounded-xl border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {placeSearching && (
                      <p className="text-stone px-3 py-3 text-center text-xs">검색 중…</p>
                    )}
                    {!placeSearching && placeKeyword.trim() && placeResults.length === 0 && (
                      <p className="text-stone px-3 py-3 text-center text-xs">검색 결과가 없어요</p>
                    )}
                    {!placeSearching &&
                      placeResults.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => {
                            setSelectedPlace(p);
                            setShowPlacePicker(false);
                          }}
                          className="border-hairline-soft hover:bg-surface-soft flex w-full items-center gap-2.5 border-b px-3 py-2.5 text-left transition-colors last:border-0"
                        >
                          {p.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.image}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="bg-surface text-stone flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                              <MapPin className="h-4 w-4" />
                            </div>
                          )}
                          <p className="text-ink truncate text-sm font-medium">{p.name}</p>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {selectedBoard?.rating_yn && selectedPlace && (
            <StarRatingInput label="장소 별점" value={rating} onChange={setRating} />
          )}
        </div>
      </div>

      {/* 코스 첨부 */}
      <div>
        <p className="text-ink mb-2 text-sm font-semibold">
          코스 첨부 <span className="text-stone font-normal">(선택)</span>
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {selectedCourse ? (
            <span className="border-hairline bg-surface-soft inline-flex max-w-full items-center gap-2 rounded-xl border py-0.5 pr-0.5 pl-1.5 text-sm">
              <span className="bg-navy-50 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
                <Route className="text-navy-600 h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-ink min-w-0 truncate font-medium">{selectedCourse.name}</span>
              <button
                onClick={() => setSelectedCourse(null)}
                aria-label="코스 첨부 해제"
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center"
              >
                <X className="text-stone hover:text-ink h-4 w-4" />
              </button>
            </span>
          ) : (
            <div ref={coursePickerRef} className="relative">
              <button
                onClick={() => setShowCoursePicker((v) => !v)}
                type="button"
                className="border-hairline text-steel hover:bg-surface-soft focus-visible:ring-ring/50 flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <Route className="h-4 w-4" />
                코스 추가
              </button>
              {showCoursePicker && (
                <div className="border-hairline bg-background absolute bottom-full left-0 z-20 mb-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border shadow-lg">
                  <div className="border-hairline-soft border-b p-2">
                    <input
                      autoFocus
                      value={courseKeyword}
                      onChange={(e) => setCourseKeyword(e.target.value)}
                      placeholder="코스 이름 검색"
                      className="border-hairline bg-surface-soft text-ink placeholder:text-stone focus-visible:ring-ring/40 h-11 w-full rounded-xl border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {courseSearching && (
                      <p className="text-stone px-3 py-3 text-center text-xs">검색 중…</p>
                    )}
                    {!courseSearching && courseKeyword.trim() && courseResults.length === 0 && (
                      <p className="text-stone px-3 py-3 text-center text-xs">검색 결과가 없어요</p>
                    )}
                    {!courseSearching &&
                      courseResults.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            setSelectedCourse(c);
                            setShowCoursePicker(false);
                          }}
                          className="border-hairline-soft hover:bg-surface-soft flex w-full items-center gap-2.5 border-b px-3 py-2.5 text-left transition-colors last:border-0"
                        >
                          <div className="bg-navy-100 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                            <Route className="text-navy-600 h-4 w-4" />
                          </div>
                          <p className="text-ink min-w-0 flex-1 truncate text-sm font-medium">
                            {c.name}
                          </p>
                          {c.isMine && (
                            <span className="bg-navy-100 text-navy-600 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                              내 코스
                            </span>
                          )}
                          {c.isLiked && (
                            <Heart className="h-3.5 w-3.5 shrink-0 fill-red-500 text-red-500" />
                          )}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {selectedBoard?.rating_yn && selectedCourse && (
            <StarRatingInput label="코스 별점" value={courseRating} onChange={setCourseRating} />
          )}
        </div>
      </div>

      {/* 하단 등록 버튼 (모바일용) */}
      <Button
        variant="accent"
        size="lg"
        onClick={handleSubmit}
        disabled={!canSubmit || submitting}
        className="h-12 w-full sm:hidden"
      >
        {isEditing ? "수정 완료" : "등록하기"}
      </Button>
      {loginDialog}
    </div>
  );
}

// ── 게시글 상세 ──────────────────────────────────────────
type PostDetail = {
  id: number;
  board_id: number;
  board_nm: string;
  title: string;
  content: string;
  writer_nm: string;
  writer_community_level?: number;
  rating: number | null;
  course_rating: number | null;
  view_cnt: number;
  like_cnt: number;
  comment_cnt: number;
  notice_yn: boolean;
  created_at: string;
  attached_place: { content_id: string; name: string; image: string } | null;
  attached_course: { course_id: number; course_nm: string } | null;
  images: string[];
  files: AttachedFile[];
  can_edit: boolean;
  can_delete: boolean;
  comment_yn: boolean;
  liked: boolean;
  reply_yn: boolean;
  can_manage_reply: boolean;
  reply: PostReply | null;
};

type PostReply = {
  reply_id: number;
  content: string;
  writer_nm: string;
  created_at: string;
  updated_at: string;
};

type CommentItem = {
  id: number;
  content: string;
  created_at: string;
  author_nickname: string;
  author_community_level?: number;
  can_edit: boolean;
};

function CommunityDetail({ id }: { id: string }) {
  const router = useRouter();
  const auth = useOptionalAuth();
  const { confirm: dialogConfirm, alert: dialogAlert, dialog: dialogNode } = useConfirmDialog();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [liking, setLiking] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [replyEditing, setReplyEditing] = useState(false);
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<
    { type: "post" } | { type: "comment"; commentId: number } | null
  >(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const imageScrollRef = useRef<HTMLDivElement>(null);
  const imageDragRef = useRef({ dragging: false, moved: false, startX: 0, startScrollLeft: 0 });

  // 지도의 리뷰 클릭처럼, 게시판 목록이 아니라 다른 화면(지도의 검색/필터 상태 등)에서
  // 들어온 경우가 많아 무조건 게시판 목록이 아니라 실제 이전 화면으로 돌아간다.
  // 앱 내 히스토리가 없을 때(직접 링크 접속 등)만 목록으로 대체 이동한다.
  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/community");
  };

  // 스크롤바를 숨긴 대신, 세로 휠 입력을 가로 스크롤로 변환해 마우스 휠로도 넘길 수 있게 한다.
  useEffect(() => {
    const el = imageScrollRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY === 0 || e.deltaX !== 0) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [post?.images.length]);

  // 이미지는 기본적으로 브라우저가 드래그 대상으로 취급해 마우스로 끌면 스크롤 대신
  // 이미지 고스트/선택 블록이 뜬다. 직접 드래그를 가로채 스크롤로 처리한다.
  useEffect(() => {
    const el = imageScrollRef.current;
    if (!el) return;
    const drag = imageDragRef.current;
    const handleMouseDown = (e: MouseEvent) => {
      drag.dragging = true;
      drag.moved = false;
      drag.startX = e.pageX;
      drag.startScrollLeft = el.scrollLeft;
      e.preventDefault();
    };
    const handleMouseMove = (e: MouseEvent) => {
      if (!drag.dragging) return;
      const delta = e.pageX - drag.startX;
      if (Math.abs(delta) > 5) drag.moved = true;
      el.scrollLeft = drag.startScrollLeft - delta;
    };
    const handleMouseUp = () => {
      drag.dragging = false;
    };
    el.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      el.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [post?.images.length]);

  useEffect(() => {
    if (lightboxIndex === null || !post) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      else if (e.key === "ArrowLeft")
        setLightboxIndex((i) =>
          i === null ? i : (i - 1 + post.images.length) % post.images.length
        );
      else if (e.key === "ArrowRight")
        setLightboxIndex((i) => (i === null ? i : (i + 1) % post.images.length));
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIndex, post]);

  const handleToggleLike = async () => {
    if (liking) return;
    if (!(await requireLoginOrRedirect(auth?.user, router, `/community/${id}`, dialogConfirm)))
      return;
    setLiking(true);
    try {
      const res = await fetch(`/api/community/board-posts/${id}/like`, { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as {
        liked?: boolean;
        like_cnt?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "처리에 실패했습니다.");
      setPost((prev) =>
        prev ? { ...prev, liked: !!json.liked, like_cnt: json.like_cnt ?? prev.like_cnt } : prev
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "좋아요 처리 실패");
    } finally {
      setLiking(false);
    }
  };

  const loadComments = useCallback(async () => {
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const res = await fetch(`/api/community/board-posts/${id}/comments`);
      if (!res.ok) throw new Error(await parseJsonError(res, "댓글을 불러오지 못했습니다"));
      const json = (await res.json().catch(() => ({}))) as { comments?: CommentItem[] };
      setComments(json.comments ?? []);
    } catch (e) {
      setCommentsError(e instanceof Error ? e.message : "댓글을 불러오지 못했습니다");
      setComments([]);
    } finally {
      setCommentsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    queueMicrotask(() => void loadComments());
  }, [loadComments]);

  const handleCommentSubmit = async () => {
    if (!commentInput.trim() || commentSubmitting) return;
    if (!(await requireLoginOrRedirect(auth?.user, router, `/community/${id}`, dialogConfirm)))
      return;
    setCommentSubmitting(true);
    setCommentError(null);
    try {
      const res = await fetch(`/api/community/board-posts/${id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentInput.trim() })
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "댓글 등록에 실패했습니다.");
      setCommentInput("");
      await loadComments();
      setPost((prev) => (prev ? { ...prev, comment_cnt: prev.comment_cnt + 1 } : prev));
    } catch (e) {
      setCommentError(e instanceof Error ? e.message : "댓글 등록 실패");
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleCommentDelete = async (commentId: number) => {
    if (!(await dialogConfirm("이 댓글을 삭제할까요?"))) return;
    setCommentError(null);
    try {
      const res = await fetch(`/api/community/board-posts/${id}/comments/${commentId}`, {
        method: "DELETE"
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "삭제에 실패했습니다.");
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setPost((prev) =>
        prev ? { ...prev, comment_cnt: Math.max(0, prev.comment_cnt - 1) } : prev
      );
    } catch (e) {
      setCommentError(e instanceof Error ? e.message : "삭제 실패");
    }
  };

  const startEditComment = (c: CommentItem) => {
    setEditingCommentId(c.id);
    setEditingContent(c.content);
  };

  const saveEditComment = async () => {
    if (!editingCommentId || !editingContent.trim()) return;
    setCommentError(null);
    try {
      const res = await fetch(`/api/community/board-posts/${id}/comments/${editingCommentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editingContent.trim() })
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "수정에 실패했습니다.");
      setComments((prev) =>
        prev.map((c) => (c.id === editingCommentId ? { ...c, content: editingContent.trim() } : c))
      );
      setEditingCommentId(null);
    } catch (e) {
      setCommentError(e instanceof Error ? e.message : "수정 실패");
    }
  };

  const handleReplyCreate = async () => {
    if (!replyDraft.trim() || replySubmitting) return;
    setReplySubmitting(true);
    setReplyError(null);
    try {
      const res = await fetch(`/api/community/board-posts/${id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyDraft.trim() })
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        reply?: PostReply;
      };
      if (!res.ok) throw new Error(json.error ?? "답변 등록에 실패했습니다.");
      setPost((prev) => (prev ? { ...prev, reply: json.reply ?? null } : prev));
      setReplyDraft("");
    } catch (e) {
      setReplyError(e instanceof Error ? e.message : "답변 등록 실패");
    } finally {
      setReplySubmitting(false);
    }
  };

  const startReplyEdit = () => {
    if (!post?.reply) return;
    setReplyDraft(post.reply.content);
    setReplyEditing(true);
    setReplyError(null);
  };

  const handleReplyUpdate = async () => {
    if (!replyDraft.trim() || replySubmitting) return;
    setReplySubmitting(true);
    setReplyError(null);
    try {
      const res = await fetch(`/api/community/board-posts/${id}/reply`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: replyDraft.trim() })
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        reply?: PostReply;
      };
      if (!res.ok) throw new Error(json.error ?? "답변 수정에 실패했습니다.");
      setPost((prev) => (prev ? { ...prev, reply: json.reply ?? null } : prev));
      setReplyEditing(false);
    } catch (e) {
      setReplyError(e instanceof Error ? e.message : "답변 수정 실패");
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleReplyDelete = async () => {
    if (!(await dialogConfirm("등록된 답변을 삭제할까요?"))) return;
    setReplyError(null);
    try {
      const res = await fetch(`/api/community/board-posts/${id}/reply`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "답변 삭제에 실패했습니다.");
      setPost((prev) => (prev ? { ...prev, reply: null } : prev));
      setReplyDraft("");
      setReplyEditing(false);
    } catch (e) {
      setReplyError(e instanceof Error ? e.message : "답변 삭제 실패");
    }
  };

  const handleDelete = async () => {
    if (!(await dialogConfirm("이 게시글을 삭제할까요? 되돌릴 수 없습니다."))) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/community/board-posts/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "삭제에 실패했습니다.");
      router.push("/community");
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 실패");
      setDeleting(false);
    }
  };

  const handleReportPost = async () => {
    if (!(await requireLoginOrRedirect(auth?.user, router, `/community/${id}`, dialogConfirm)))
      return;
    setReportTarget({ type: "post" });
  };

  const handleCommentReport = async (commentId: number) => {
    if (!(await requireLoginOrRedirect(auth?.user, router, `/community/${id}`, dialogConfirm)))
      return;
    setReportTarget({ type: "comment", commentId });
  };

  // 신고 사유 선택 모달(ReportReasonDialog)에서 사유를 고르고 제출했을 때 실제 신고를 접수한다.
  const submitReport = async (reasonCode: string) => {
    const target = reportTarget;
    if (!target) return;
    setReportSubmitting(true);
    try {
      const url =
        target.type === "post"
          ? `/api/community/board-posts/${id}/report`
          : `/api/community/board-posts/${id}/comments/${target.commentId}/report`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reasonCode })
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; hidden?: boolean };
      if (!res.ok) throw new Error(json.error ?? "신고에 실패했습니다.");
      setReportTarget(null);
      await dialogAlert(
        json.hidden
          ? `신고가 접수됐어요. 누적 신고로 ${target.type === "post" ? "게시글" : "댓글"}이 숨김 처리됐어요.`
          : "신고가 접수됐어요."
      );
      if (target.type === "comment" && json.hidden) {
        setComments((prev) => prev.filter((c) => c.id !== target.commentId));
      }
    } catch (e) {
      setReportTarget(null);
      await dialogAlert(e instanceof Error ? e.message : "신고에 실패했습니다.");
    } finally {
      setReportSubmitting(false);
    }
  };

  const loadPost = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/community/board-posts/${id}`);
      const json = (await res.json().catch(() => ({}))) as {
        post?: PostDetail;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "게시글을 불러오지 못했습니다.");
      const loaded = json.post ?? null;
      setPost(loaded);

      // 세션당 1회만 조회수 증가 (Strict Mode 이중 effect·재진입 중복 방지)
      if (loaded && typeof window !== "undefined") {
        const key = `board-post-viewed:${id}`;
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          void fetch(`/api/community/board-posts/${id}/view`, { method: "POST" })
            .then(async (r) => {
              if (!r.ok) return;
              const body = (await r.json().catch(() => ({}))) as { view_cnt?: number };
              if (typeof body.view_cnt === "number") {
                setPost((prev) => (prev ? { ...prev, view_cnt: body.view_cnt! } : prev));
              }
            })
            .catch(() => {});
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "로드 실패");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    queueMicrotask(() => void loadPost());
  }, [loadPost]);

  if (loading) {
    return (
      <div role="status" aria-label="게시글을 불러오는 중" className="animate-pulse space-y-5">
        <div className="bg-surface h-11 w-24 rounded-xl" />
        <div className="space-y-3">
          <div className="bg-surface h-6 w-4/5 rounded" />
          <div className="flex items-center gap-2.5">
            <div className="bg-surface h-9 w-9 rounded-full" />
            <div className="bg-surface h-4 w-32 rounded" />
          </div>
        </div>
        <div className="border-hairline-soft space-y-2.5 border-t pt-5">
          <div className="bg-surface h-4 w-full rounded" />
          <div className="bg-surface h-4 w-5/6 rounded" />
          <div className="bg-surface h-4 w-2/3 rounded" />
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" className="min-h-11" onClick={goBack}>
          <ArrowLeft className="h-4 w-4" />
          목록으로
        </Button>
        <CommunityContentError message={error ?? "게시글을 찾을 수 없습니다."} onRetry={loadPost} />
      </div>
    );
  }

  const postAuthor = formatCommunityAuthorName(post.writer_nm);
  // 제목 → 작성자 등급 → 작성자 → "2026년 8월 11일 오후 1시 23분 작성" 순으로 읽는다.
  const postMetaSpeech = buildCommunityMetaSpeech({
    title: post.title,
    level: formatCommunityLevelForSpeech(post.writer_community_level),
    author: postAuthor,
    createdAt: post.created_at
  });

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareNotice("링크를 복사했어요");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setShareNotice("링크를 복사하지 못했어요");
    }
    window.setTimeout(() => setShareNotice(null), 2500);
  };

  const commentInputClass =
    "border-hairline bg-background text-ink placeholder:text-stone focus-visible:border-ink/40 focus-visible:ring-ring/40 min-h-11 w-full rounded-xl border px-4 text-[15px] focus-visible:ring-2 focus-visible:outline-none";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="-ml-2 flex min-h-11 items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="min-h-11 min-w-11"
          onClick={goBack}
          aria-label="목록"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <Badge tone={post.notice_yn ? "warn" : "tag"} shape="tag">
          {post.notice_yn ? "공지" : post.board_nm}
        </Badge>
        {(post.can_edit || post.can_delete) && (
          <div className="ml-auto flex items-center">
            {post.can_edit && (
              <Button
                variant="ghost"
                size="sm"
                className="text-steel min-h-11"
                onClick={() => router.push(`/community/new?edit=${post.id}`)}
              >
                <Pencil className="h-4 w-4" />
                수정
              </Button>
            )}
            {post.can_delete && (
              <Button
                variant="ghost"
                size="sm"
                className="text-error min-h-11"
                disabled={deleting}
                onClick={handleDelete}
              >
                <Trash2 className="h-4 w-4" />
                삭제
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Post */}
      <article>
        <header
          className="space-y-4"
          data-speakable="true"
          tabIndex={0}
          aria-label={postMetaSpeech}
          data-speak-text={postMetaSpeech}
        >
          <h1
            aria-hidden="true"
            className="text-ink text-[22px] leading-snug font-bold tracking-[-0.02em] [overflow-wrap:anywhere] break-keep"
          >
            {post.title}
          </h1>
          <div aria-hidden="true" className="flex items-center gap-2.5">
            <span className="bg-surface text-steel flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {postAuthor.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="text-ink truncate text-sm font-semibold">{postAuthor}</span>
                <CommunityLevelBadge
                  level={post.writer_community_level}
                  size="sm"
                  className="shrink-0"
                />
              </div>
              <time
                className="text-stone mt-0.5 block text-xs tabular-nums"
                dateTime={post.created_at}
              >
                {formatCommunityDateTime(post.created_at)}
                <span className="mx-1">·</span>
                조회 {post.view_cnt}
              </time>
            </div>
          </div>
        </header>

        <div
          className="border-hairline-soft mt-5 border-t pt-5"
          data-speakable="true"
          tabIndex={0}
          aria-label={`본문 내용, ${post.content}`}
        >
          <p
            aria-hidden="true"
            className="text-ink/90 text-[15px] leading-7 [overflow-wrap:anywhere] break-keep whitespace-pre-wrap md:text-base md:leading-8"
          >
            {post.content}
          </p>

          {post.images.length > 0 && (
            <div className="relative mt-5">
              <div
                ref={imageScrollRef}
                className="-mx-4 flex cursor-grab snap-x snap-mandatory [scrollbar-width:none] gap-2 overflow-x-auto scroll-smooth px-4 active:cursor-grabbing sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
              >
                {post.images.map((img, i) => (
                  <button
                    key={img}
                    type="button"
                    aria-label={`사진 ${i + 1} / ${post.images.length} 크게 보기`}
                    onClick={() => {
                      if (imageDragRef.current.moved) return;
                      setLightboxIndex(i);
                    }}
                    className={`bg-surface focus-visible:ring-ring/50 aspect-[4/3] shrink-0 snap-start overflow-hidden rounded-xl select-none focus-visible:ring-2 focus-visible:outline-none ${
                      post.images.length === 1 ? "w-full" : "w-[82%] sm:w-[22rem]"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img}
                      alt=""
                      draggable={false}
                      className="h-full w-full object-cover select-none"
                    />
                  </button>
                ))}
              </div>
              {post.images.length > 1 && (
                <p className="text-stone mt-2 text-xs" aria-hidden="true">
                  사진 {post.images.length}장 · 옆으로 넘겨 보기
                </p>
              )}
            </div>
          )}

          {post.files.length > 0 && (
            <ul className="mt-5 space-y-2">
              {post.files.map((f) => (
                <li key={f.url}>
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border-hairline hover:bg-surface-soft bg-background flex min-h-11 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition-colors"
                  >
                    <Paperclip className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="text-ink min-w-0 flex-1 truncate">{f.name}</span>
                    <Download className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </article>

      {/* 첨부된 장소 · 코스 */}
      {(post.attached_place || post.attached_course) && (
        <section aria-label="첨부된 장소 · 코스" className="space-y-2">
          {post.attached_place && (
            <button
              onClick={() => router.push(`/map?contentId=${post.attached_place!.content_id}`)}
              aria-label={`첨부된 장소, ${post.attached_place.name}${
                post.rating != null ? `, 별점 ${post.rating}점` : ""
              }, 지도에서 보기`}
              data-speakable="true"
              className="border-hairline hover:bg-surface-soft bg-background focus-visible:ring-ring/50 flex min-h-16 w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              {post.attached_place.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={post.attached_place.image}
                  alt=""
                  className="bg-surface h-12 w-12 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <span className="bg-surface flex h-12 w-12 shrink-0 items-center justify-center rounded-xl">
                  <MapPin className="text-steel h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1" aria-hidden="true">
                <p className="text-ink truncate text-[15px] font-semibold">
                  {post.attached_place.name}
                </p>
                <p className="text-stone mt-0.5 flex items-center gap-1.5 text-xs">
                  <span>장소</span>
                  {post.rating != null && (
                    <>
                      <span>·</span>
                      <span className="text-steel inline-flex items-center gap-0.5">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        {post.rating}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="text-steel inline-flex shrink-0 items-center gap-0.5 text-sm font-medium"
              >
                <span className="hidden sm:inline">지도에서 보기</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          )}
          {post.attached_course && (
            <button
              onClick={() =>
                router.push(
                  buildCourseHrefFromCommunityPost(post.attached_course!.course_id, post.id)
                )
              }
              aria-label={`첨부된 코스, ${post.attached_course.course_nm}${
                post.course_rating != null ? `, 별점 ${post.course_rating}점` : ""
              }, 코스 상세보기`}
              data-speakable="true"
              className="border-hairline hover:bg-surface-soft bg-background focus-visible:ring-ring/50 flex min-h-16 w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="bg-navy-50 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl">
                <Route className="text-navy-600 h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1" aria-hidden="true">
                <p className="text-ink line-clamp-1 text-[15px] font-semibold">
                  {post.attached_course.course_nm}
                </p>
                <p className="text-stone mt-0.5 flex items-center gap-1.5 text-xs">
                  <span>코스</span>
                  {post.course_rating != null && (
                    <>
                      <span>·</span>
                      <span className="text-steel inline-flex items-center gap-0.5">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        {post.course_rating}
                      </span>
                    </>
                  )}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="text-steel inline-flex shrink-0 items-center gap-0.5 text-sm font-medium"
              >
                <span className="hidden sm:inline">코스 상세보기</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          )}
        </section>
      )}

      {/* Actions */}
      <div className="border-hairline-soft flex items-center gap-1 border-y py-1.5">
        {/* 장소가 첨부된 경우 별점은 위 장소 카드에 표시하므로 여기선 생략 — 장소 없이 별점만
            남아 있는 예전 글(장소 첨부가 선택 사항이던 시절 데이터)만 여기서 보여준다. */}
        {post.rating != null && !post.attached_place && (
          <div className="text-steel flex items-center gap-1 px-2 text-sm">
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
            <span>{post.rating}</span>
          </div>
        )}
        <button
          type="button"
          onClick={handleToggleLike}
          disabled={liking}
          aria-pressed={post.liked}
          aria-label={`즐겨찾기 ${post.liked ? "해제" : "추가"}, 현재 ${post.like_cnt}개`}
          className={`focus-visible:ring-ring/50 flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98] ${
            post.liked ? "text-red-600" : "text-steel hover:bg-surface"
          }`}
        >
          <Heart
            className={`h-5 w-5 ${post.liked ? "fill-red-500 text-red-500" : ""}`}
            aria-hidden="true"
          />
          <span className="tabular-nums">{post.like_cnt}</span>
        </button>
        <div
          className="text-steel flex min-h-11 items-center gap-1.5 px-3 text-sm font-medium"
          aria-label={`댓글 ${post.comment_cnt}개`}
          role="img"
        >
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          <span aria-hidden="true" className="tabular-nums">
            {post.comment_cnt}
          </span>
        </div>
        <div className="ml-auto flex items-center">
          <button
            type="button"
            onClick={handleShare}
            aria-label="공유하기"
            className="text-steel hover:bg-surface focus-visible:ring-ring/50 flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="hidden sm:inline">공유</span>
          </button>
          {!post.can_edit && (
            <button
              onClick={handleReportPost}
              className="text-stone hover:text-error focus-visible:ring-ring/50 flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Flag className="h-4 w-4" aria-hidden="true" />
              신고
            </button>
          )}
        </div>
      </div>
      {shareNotice && (
        <p role="status" className="text-steel -mt-4 text-center text-sm">
          {shareNotice}
        </p>
      )}

      {/* Reply */}
      {post.reply_yn && (
        <section className="space-y-3">
          <h2 className="text-ink text-lg font-semibold">답변</h2>

          {replyError && (
            <div
              role="alert"
              className="border-error/30 text-error rounded-xl border bg-red-50 px-4 py-3 text-sm dark:bg-red-950/20"
            >
              {replyError}
            </div>
          )}

          {post.reply && !replyEditing ? (
            <div className="bg-surface-soft rounded-2xl p-4">
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm">
                  <span className="text-ink font-semibold">
                    {formatCommunityAuthorName(post.reply.writer_nm)}
                  </span>
                  <span className="text-stone text-xs tabular-nums">
                    {formatCommunityDate(post.reply.updated_at)}
                  </span>
                </div>
                {post.can_manage_reply && (
                  <div className="-mr-2 flex shrink-0 items-center">
                    <button
                      onClick={startReplyEdit}
                      className="text-stone hover:text-ink min-h-11 px-2 text-xs font-semibold"
                    >
                      수정
                    </button>
                    <button
                      onClick={handleReplyDelete}
                      className="text-stone hover:text-error min-h-11 px-2 text-xs font-semibold"
                    >
                      삭제
                    </button>
                  </div>
                )}
              </div>
              <p className="text-ink/90 text-[15px] leading-relaxed break-keep whitespace-pre-wrap">
                {post.reply.content}
              </p>
            </div>
          ) : post.can_manage_reply ? (
            <div className="space-y-2">
              <textarea
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                placeholder="답변을 입력하세요"
                aria-label="답변을 입력하세요"
                rows={4}
                className={`${commentInputClass} py-3 leading-relaxed`}
              />
              <div className="flex justify-end gap-2">
                {replyEditing && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    onClick={() => {
                      setReplyEditing(false);
                      setReplyDraft("");
                      setReplyError(null);
                    }}
                  >
                    취소
                  </Button>
                )}
                <Button
                  variant="accent"
                  size="sm"
                  className="min-h-11 px-5"
                  disabled={!replyDraft.trim() || replySubmitting}
                  onClick={replyEditing ? handleReplyUpdate : handleReplyCreate}
                >
                  {replyEditing ? "저장" : "등록"}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-stone text-sm">등록된 답변이 없습니다.</p>
          )}
        </section>
      )}

      {/* Comments */}
      {post.comment_yn && (
        <section className="space-y-3">
          <h2 className="text-ink text-lg font-semibold">
            댓글 <span className="text-steel tabular-nums">{post.comment_cnt}</span>
          </h2>

          {commentError && (
            <div
              role="alert"
              className="border-error/30 text-error rounded-xl border bg-red-50 px-4 py-3 text-sm dark:bg-red-950/20"
            >
              {commentError}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCommentSubmit()}
              placeholder="댓글을 입력하세요"
              aria-label="댓글을 입력하세요"
              className={`${commentInputClass} min-w-0 flex-1`}
            />
            <Button
              variant="accent"
              onClick={handleCommentSubmit}
              disabled={!commentInput.trim() || commentSubmitting}
              className="min-h-11 shrink-0 px-5"
            >
              등록
            </Button>
          </div>

          <div>
            {commentsLoading && (
              <div role="status" aria-label="댓글을 불러오는 중" className="space-y-4 py-2">
                {[0, 1].map((i) => (
                  <div key={i} className="animate-pulse space-y-2">
                    <div className="bg-surface h-3.5 w-32 rounded" />
                    <div className="bg-surface h-4 w-3/4 rounded" />
                  </div>
                ))}
              </div>
            )}
            {!commentsLoading && commentsError && (
              <CommunityContentError message={commentsError} onRetry={() => void loadComments()} />
            )}
            {!commentsLoading && !commentsError && comments.length === 0 && (
              <p className="text-stone flex items-center justify-center gap-1.5 py-6 text-sm">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />첫 댓글을 남겨보세요.
              </p>
            )}
            {!commentsLoading && !commentsError && comments.length > 0 && (
              <ul className="divide-hairline-soft divide-y">
                {comments.map((c) => {
                  const commentAuthor = formatCommunityAuthorName(c.author_nickname);
                  return (
                    <li
                      key={c.id}
                      className="py-3.5"
                      data-speakable="true"
                      tabIndex={0}
                      aria-label={buildCommunityMetaSpeech({
                        level: formatCommunityLevelForSpeech(c.author_community_level),
                        author: commentAuthor,
                        createdAt: c.created_at,
                        extra: [c.content]
                      })}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          aria-hidden="true"
                          className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 pt-0.5 text-sm"
                        >
                          <span className="text-ink truncate font-semibold">{commentAuthor}</span>
                          <CommunityLevelBadge
                            level={c.author_community_level}
                            size="sm"
                            showLabel={false}
                          />
                          <time className="text-stone text-xs tabular-nums" dateTime={c.created_at}>
                            {formatCommunityDateTime(c.created_at)}
                          </time>
                        </div>
                        {editingCommentId !== c.id && (
                          <div className="-mt-2.5 -mr-2 flex shrink-0 items-center">
                            {c.can_edit ? (
                              <>
                                <button
                                  onClick={() => startEditComment(c)}
                                  className="text-stone hover:text-ink min-h-11 px-2 text-xs font-semibold"
                                >
                                  수정
                                </button>
                                <button
                                  onClick={() => handleCommentDelete(c.id)}
                                  className="text-stone hover:text-error min-h-11 px-2 text-xs font-semibold"
                                >
                                  삭제
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => handleCommentReport(c.id)}
                                className="text-stone hover:text-error min-h-11 px-2 text-xs font-semibold"
                              >
                                신고
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      {editingCommentId === c.id ? (
                        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && saveEditComment()}
                            aria-label="댓글 수정"
                            className={`${commentInputClass} flex-1`}
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="accent"
                              className="min-h-11 flex-1 sm:flex-none"
                              onClick={saveEditComment}
                            >
                              저장
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="min-h-11 flex-1 sm:flex-none"
                              onClick={() => setEditingCommentId(null)}
                            >
                              취소
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p
                          aria-hidden="true"
                          className="text-ink/90 mt-1 text-[15px] leading-relaxed [overflow-wrap:anywhere] break-keep whitespace-pre-wrap"
                        >
                          {c.content}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* 이미지 라이트박스 */}
      {lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`사진 ${lightboxIndex + 1} / ${post.images.length}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            onClick={() => setLightboxIndex(null)}
            aria-label="닫기"
            className="text-fixed-white/80 hover:text-fixed-white absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2 flex h-12 w-12 items-center justify-center rounded-full transition-colors"
          >
            <X className="h-7 w-7" />
          </button>
          {post.images.length > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((i) =>
                  i === null ? i : (i - 1 + post.images.length) % post.images.length
                );
              }}
              aria-label="이전 사진"
              className="text-fixed-white/80 hover:text-fixed-white absolute left-1 flex h-12 w-12 items-center justify-center rounded-full bg-black/30 transition-colors sm:left-4"
            >
              <ChevronLeft className="h-7 w-7" />
            </button>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.images[lightboxIndex]}
            alt=""
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
          />
          {post.images.length > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((i) => (i === null ? i : (i + 1) % post.images.length));
              }}
              aria-label="다음 사진"
              className="text-fixed-white/80 hover:text-fixed-white absolute right-1 flex h-12 w-12 items-center justify-center rounded-full bg-black/30 transition-colors sm:right-4"
            >
              <ChevronRight className="h-7 w-7" />
            </button>
          )}
          {post.images.length > 1 && (
            <div className="text-fixed-white/80 absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 text-sm tabular-nums">
              {lightboxIndex + 1} / {post.images.length}
            </div>
          )}
        </div>
      )}
      <ReportReasonDialog
        open={!!reportTarget}
        onCancel={() => setReportTarget(null)}
        onSubmit={submitReport}
        submitting={reportSubmitting}
      />
      {dialogNode}
    </div>
  );
}
