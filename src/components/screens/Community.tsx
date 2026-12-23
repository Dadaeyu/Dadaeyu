"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Heart,
  MessageCircle,
  Image as ImageIcon,
  X,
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
  Share2,
  AlertCircle,
  RotateCw,
  ArrowUp,
  CornerDownRight,
  Pin,
  Camera,
  Check
} from "lucide-react";
import { Select } from "@/components/ui/Select";
import { useConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  formatCommunityDate,
  formatCommunityDateTime,
  formatCommunityAuthorName,
  formatCommunityRelativeTime,
  buildCommunityMetaSpeech,
  getCommunityEventDday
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
  CommunityNoticeList,
  CommunityEmptyState,
  CommunityNewsStrip,
  CommunityPopularPlaceReviews,
  communityBoardIcon,
  communityBoardToneClass,
  type BoardListItem
} from "@/components/community/CommunityListViews";
import { CommunityAvatar, DetailTopBar } from "@/components/community/CommunityDetailChrome";
import { SymbolIcon } from "@/components/ui/SymbolIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import { haptic } from "@/lib/haptics";
import { getTodayKstDate } from "@/lib/community/event-ui";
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

type BoardPostItem = BoardListItem & { board_id: number };

/** 글 등록·수정 직후 상세 화면에서 띄울 토스트 문구(화면 이동을 건너 전달). */
const COMMUNITY_FLASH_KEY = "dadaeyu:community-flash";

type MainTab = "board" | "notice" | "event" | "faq";

/** 좋아요 하트가 톡 튀는 모션 — 동작 줄이기를 켰으면 생략한다. */
function bounceIcon(el: Element | null | undefined) {
  if (!el || typeof window === "undefined" || typeof el.animate !== "function") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  el.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.35)", offset: 0.35 },
      { transform: "scale(0.9)", offset: 0.7 },
      { transform: "scale(1)" }
    ],
    { duration: 420, easing: "cubic-bezier(.2,.9,.3,1.2)" }
  );
}

async function parseJsonError(res: Response, fallback: string): Promise<string> {
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  return json.error ?? `${fallback} (${res.status})`;
}

function CommunityContentError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <CommunityEmptyState
      tone="error"
      title={message}
      description="잠시 후 다시 시도해 주세요."
      action={
        <button
          type="button"
          onClick={onRetry}
          className="bg-surface text-ink pressable focus-visible:ring-ring text-label inline-flex h-11 items-center gap-1.5 rounded-xl px-4 font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          다시 시도
        </button>
      }
    />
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
        className="bg-elevated text-slate text-label h-11 min-h-11 w-auto gap-1.5 rounded-full border-0 pr-3 pl-4 font-semibold whitespace-nowrap"
        options={COMMUNITY_PAGE_SIZES.map((n) => ({ value: String(n), label: `${n}개씩` }))}
      />
    </div>
  );
}

// 목록 위 "전체 n개 · n개씩" 줄 — 모든 탭이 같은 문법을 쓴다.
function ListToolbar({
  loading,
  total,
  pageSize,
  onPageSizeChange,
  children
}: {
  loading: boolean;
  total: number;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      {children}
      <p className="text-steel text-label font-normal" aria-live="polite">
        {loading ? (
          " "
        ) : (
          <>
            전체 <span className="text-ink tabular font-semibold">{total}</span>개
          </>
        )}
      </p>
      <PageSizeSelect value={pageSize} disabled={loading} onChange={onPageSizeChange} />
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

  // 커뮤니티 홈 상단 — 필독 공지·진행 중 이벤트 띠, 많이 본 장소 후기
  const [newsNotices, setNewsNotices] = useState<CommunityNoticeItem[]>([]);
  const [newsEvents, setNewsEvents] = useState<CommunityEventItem[]>([]);
  const [popularPosts, setPopularPosts] = useState<BoardPostItem[]>([]);
  const [popularLoading, setPopularLoading] = useState(true);
  const [fabCompact, setFabCompact] = useState(false);

  const loadHighlights = useCallback(async (isCancelled: () => boolean) => {
    const getJson = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null));
    const [noticeRes, eventRes, postRes] = await Promise.allSettled([
      getJson("/api/community/notices?page=1&pageSize=10"),
      getJson("/api/community/events?page=1&pageSize=10"),
      getJson("/api/community/board-posts?page=1&pageSize=30")
    ]);
    if (isCancelled()) return;
    const itemsOf = <T,>(r: PromiseSettledResult<unknown>): T[] =>
      r.status === "fulfilled" ? (((r.value as { items?: T[] } | null)?.items ?? []) as T[]) : [];
    const today = getTodayKstDate();
    setNewsNotices(
      itemsOf<CommunityNoticeItem>(noticeRes)
        .filter((n) => n.pinned)
        .slice(0, 3)
    );
    setNewsEvents(
      itemsOf<CommunityEventItem>(eventRes)
        .filter((ev) => {
          const state = getCommunityEventDday(ev.period_label, today).state;
          return state === "ongoing" || state === "upcoming";
        })
        .slice(0, 3)
    );
    setPopularPosts(
      itemsOf<BoardPostItem>(postRes)
        .filter((p) => p.place_name && !p.notice_yn)
        .sort((a, b) => b.view_cnt - a.view_cnt)
        // 같은 장소 글이 줄을 채우지 않게 장소마다 가장 많이 본 글 하나만 남긴다.
        .filter((p, i, list) => list.findIndex((q) => q.place_name === p.place_name) === i)
        .slice(0, 8)
    );
    setPopularLoading(false);
  }, []);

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
    if (id) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void loadHighlights(() => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [id, loadHighlights]);

  // 글쓰기 버튼 — 아래로 읽어 내려가면 아이콘만 남기고, 위로 올리면 다시 펼친다.
  useEffect(() => {
    if (id) return;
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 8) return;
      setFabCompact(y > 160 && y > lastY);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [id]);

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

  const goWrite = async () => {
    const href = filter !== "all" ? `/community/new?board=${filter}` : "/community/new";
    if (!(await requireLoginOrRedirect(auth?.user, router, href, dialogConfirm))) return;
    router.push(href);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const idx = mainTabs.findIndex((t) => t.key === mainTab);
    const next =
      mainTabs[(idx + (e.key === "ArrowRight" ? 1 : -1) + mainTabs.length) % mainTabs.length];
    handleMainTabChange(next.key);
    document.getElementById(`community-tab-${next.key}`)?.focus();
  };

  const boardChips = [
    { key: "all", label: "전체" },
    ...boards.map((b) => ({ key: String(b.board_id), label: b.board_nm }))
  ];

  const showHighlights =
    !boardQuery.trim() && filter === "all" && !contentIdFilter && boardPage === 0;
  const reviewBoardId = (() => {
    const review = boards.find((b) => b.board_nm.trim() === "후기");
    return review ? String(review.board_id) : null;
  })();
  const activeBoardName = boards.find((b) => String(b.board_id) === filter)?.board_nm;
  const refreshBoard = () =>
    Promise.all([loadBoardPosts(() => false), loadHighlights(() => false)]);

  const emptyWriteButton = (
    <button
      type="button"
      onClick={goWrite}
      className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable text-label focus-visible:ring-ring inline-flex h-11 items-center gap-1 rounded-xl px-4 font-semibold focus-visible:ring-2 focus-visible:outline-none"
    >
      <Pencil className="h-4 w-4" aria-hidden="true" />첫 글 남기기
    </button>
  );
  const boardEmpty = boardQuery.trim()
    ? {
        title: `‘${boardQuery.trim()}’에 맞는 글이 없어요`,
        description: "다른 낱말로 찾아보거나 분류를 바꿔 보세요.",
        action: (
          <button
            type="button"
            onClick={() => setBoardSearchInput("")}
            className="bg-surface text-ink pressable text-label focus-visible:ring-ring inline-flex h-11 items-center rounded-xl px-4 font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            검색어 지우기
          </button>
        )
      }
    : contentIdFilter
      ? {
          title: "이 장소에 남긴 글이 아직 없어요",
          description: "다녀왔다면 첫 후기를 남겨 다른 여행자에게 알려 주세요.",
          action: emptyWriteButton
        }
      : {
          title: activeBoardName
            ? `${activeBoardName} 게시판에 아직 글이 없어요`
            : "아직 게시글이 없어요",
          description: "다녀온 곳의 후기나 궁금한 점을 먼저 남겨 보세요.",
          action: emptyWriteButton
        };

  return (
    <div className="mx-auto max-w-3xl lg:max-w-6xl">
      <h1 className="text-ink text-title break-keep">커뮤니티</h1>

      <div
        role="tablist"
        aria-label="커뮤니티 메뉴"
        className="border-hairline-soft mt-3 flex [scrollbar-width:none] flex-nowrap gap-x-5 overflow-x-auto border-b [&::-webkit-scrollbar]:hidden"
      >
        {mainTabs.map((tab) => {
          const active = mainTab === tab.key;
          return (
            <button
              key={tab.key}
              id={`community-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="community-tab-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => handleMainTabChange(tab.key)}
              onKeyDown={handleTabKeyDown}
              className={`text-subheading focus-visible:ring-ring relative -mb-px flex min-h-12 items-center rounded-t-md px-0.5 whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                active ? "text-ink" : "text-stone hover:text-steel"
              }`}
            >
              {tab.label}
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 bottom-0 h-0.5 rounded-full transition-colors ${
                  active ? "bg-ink" : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </div>

      <div
        id="community-tab-panel"
        role="tabpanel"
        aria-labelledby={`community-tab-${mainTab}`}
        className="pt-4"
      >
        {mainTab === "board" && (
          <PullToRefresh onRefresh={refreshBoard}>
            {/* 데스크톱(lg): 왼쪽 목록 + 오른쪽 소식·후기 사이드. 모바일은 위→아래 한 줄 */}
            <div className="space-y-3 pb-20 md:pb-0 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-6 lg:space-y-0">
              <h2 className="sr-only">게시판</h2>
              <aside
                aria-label="소식과 인기 후기"
                className="min-w-0 space-y-3 lg:order-2 lg:flex lg:flex-col"
              >
                {showHighlights && (
                  <>
                    <CommunityNewsStrip
                      notices={newsNotices}
                      events={newsEvents}
                      onMore={() => handleMainTabChange("notice")}
                    />
                    <CommunityPopularPlaceReviews
                      loading={popularLoading}
                      items={popularPosts}
                      onMore={
                        reviewBoardId
                          ? () => {
                              setFilter(reviewBoardId);
                              setBoardPage(0);
                            }
                          : undefined
                      }
                    />
                  </>
                )}
                <div className="surface-group hidden items-center gap-3 p-4 lg:sticky lg:top-20 lg:flex">
                  <SymbolIcon name="memo" size={40} />
                  <p className="text-ink text-subheading min-w-0 flex-1 break-keep">
                    다녀온 곳, 들려주세요
                  </p>
                  <button
                    type="button"
                    onClick={goWrite}
                    className="pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed focus-visible:ring-ring text-label inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3.5 font-semibold focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                    글쓰기
                  </button>
                </div>
              </aside>

              <div className="min-w-0 space-y-3 lg:order-1">
                <label className="bg-elevated focus-within:ring-ring flex h-12 items-center gap-3 rounded-2xl px-4 focus-within:ring-2">
                  <Search
                    className="text-ink h-5 w-5 shrink-0"
                    strokeWidth={2.25}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={boardSearchInput}
                    onChange={(e) => setBoardSearchInput(e.target.value)}
                    placeholder="제목으로 검색"
                    aria-label="제목으로 검색"
                    className="text-ink text-body placeholder:text-stone h-full min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
                  />
                  {boardSearchInput ? (
                    <button
                      type="button"
                      onClick={() => setBoardSearchInput("")}
                      aria-label="검색어 지우기"
                      className="text-stone -mr-2 flex h-11 w-11 shrink-0 items-center justify-center"
                    >
                      <span className="bg-mute/60 text-fixed-white flex h-5 w-5 items-center justify-center rounded-full">
                        <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    </button>
                  ) : null}
                </label>

                <div
                  role="group"
                  aria-label="게시판 분류"
                  className="scroll-row -mx-4 gap-2 px-4 md:mx-0 md:px-0"
                >
                  {boardChips.map((chip) => {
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
                        className={`pressable text-label focus-visible:ring-ring inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full pr-4 pl-2.5 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
                          active
                            ? "bg-accent text-accent-foreground"
                            : "bg-elevated text-slate hover:bg-elevated-pressed"
                        }`}
                      >
                        <SymbolIcon name={communityBoardIcon(chip.label)} size={22} />
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                {contentIdFilter && (
                  <div className="bg-accent-soft text-accent-soft-foreground text-label flex items-center gap-2 rounded-2xl py-1 pr-1 pl-4 font-semibold">
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">선택한 장소의 게시글만 보는 중</span>
                    <button
                      type="button"
                      onClick={() => {
                        setContentIdFilter(null);
                        setBoardPage(0);
                      }}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 font-semibold"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      초기화
                    </button>
                  </div>
                )}

                <ListToolbar
                  loading={boardLoading}
                  total={boardTotal}
                  pageSize={boardPageSize}
                  onPageSizeChange={(size) => {
                    setBoardPageSize(size);
                    setBoardPage(0);
                  }}
                />

                {boardError ? (
                  <CommunityContentError
                    message={boardError}
                    onRetry={() => loadBoardPosts(() => false)}
                  />
                ) : (
                  <CommunityBoardList
                    loading={boardLoading}
                    items={boardPosts}
                    emptyTitle={boardEmpty.title}
                    emptyDescription={boardEmpty.description}
                    emptyAction={boardEmpty.action}
                  />
                )}

                <ListPagination
                  tone="canvas"
                  page={boardPage}
                  total={boardTotal}
                  pageSize={boardPageSize}
                  disabled={boardLoading}
                  onChange={setBoardPage}
                />
              </div>

              <button
                type="button"
                onClick={goWrite}
                aria-label="글쓰기"
                className={`bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed shadow-float text-subheading focus-visible:ring-ring fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex h-14 items-center justify-center rounded-full transition-[padding,transform,box-shadow] duration-200 ease-out focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-90 active:shadow-none motion-reduce:transition-none md:right-8 md:bottom-8 lg:hidden ${
                  fabCompact ? "w-14 px-0" : "pr-5 pl-4"
                }`}
              >
                <Plus
                  className={`h-6 w-6 shrink-0 transition-transform duration-200 motion-reduce:transition-none`}
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
                <span
                  aria-hidden="true"
                  className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-200 motion-reduce:transition-none ${
                    fabCompact ? "ml-0 max-w-0 opacity-0" : "ml-1.5 max-w-20 opacity-100"
                  }`}
                >
                  글쓰기
                </span>
              </button>
            </div>
          </PullToRefresh>
        )}

        {mainTab === "notice" && (
          <div className="space-y-3 lg:max-w-[calc(100%-22.5rem)]">
            <h2 className="sr-only">공지사항</h2>
            <ListToolbar
              loading={noticeLoading}
              total={noticeTotal}
              pageSize={noticePageSize}
              onPageSizeChange={(size) => {
                setNoticePageSize(size);
                setNoticePage(0);
              }}
            />
            {noticeError ? (
              <CommunityContentError
                message={noticeError}
                onRetry={() => loadNotices(() => false)}
              />
            ) : (
              <CommunityNoticeList loading={noticeLoading} items={notices} />
            )}
            <ListPagination
              tone="canvas"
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
            <h2 className="sr-only">이벤트</h2>
            <ListToolbar
              loading={eventLoading}
              total={eventTotal}
              pageSize={eventPageSize}
              onPageSizeChange={(size) => {
                setEventPageSize(size);
                setEventPage(0);
              }}
            />
            {eventError ? (
              <CommunityContentError message={eventError} onRetry={() => loadEvents(() => false)} />
            ) : (
              <CommunityEventGrid loading={eventLoading} items={events} />
            )}
            <ListPagination
              tone="canvas"
              page={eventPage}
              total={eventTotal}
              pageSize={eventPageSize}
              disabled={eventLoading}
              onChange={setEventPage}
            />
          </div>
        )}

        {mainTab === "faq" && (
          <div className="space-y-3 lg:max-w-[calc(100%-22.5rem)]">
            <h2 className="sr-only">FAQ</h2>
            <ListToolbar
              loading={faqLoading}
              total={faqTotal}
              pageSize={faqPageSize}
              onPageSizeChange={(size) => {
                setFaqPageSize(size);
                setFaqPage(0);
              }}
            />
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
              tone="canvas"
              page={faqPage}
              total={faqTotal}
              pageSize={faqPageSize}
              disabled={faqLoading}
              onChange={setFaqPage}
            />
          </div>
        )}
      </div>
      {loginDialog}
    </div>
  );
}

// ── 글쓰기 화면 ──────────────────────────────────────────
function writeDraftKey(draft: {
  title: string;
  content: string;
  images: string[];
  files: AttachedFile[];
  placeId: string | null;
  courseId: number | null;
}) {
  return JSON.stringify(draft);
}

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
  const [editLoadError, setEditLoadError] = useState<string | null>(null);
  const [editReloadNonce, setEditReloadNonce] = useState(0);
  const [editBaseline, setEditBaseline] = useState<string | null>(null);
  const [boardsFailed, setBoardsFailed] = useState(false);
  const [boardsReloadNonce, setBoardsReloadNonce] = useState(0);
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
      .then((json) => {
        const list = (json as { boards?: CommunityBoard[] } | null)?.boards ?? [];
        setBoards(list);
        setBoardsFailed(list.length === 0);
      })
      .catch(() => setBoardsFailed(true));
  }, [boardsReloadNonce]);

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
          setEditLoadError(json.error ?? "게시글을 불러오지 못했습니다.");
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
        setEditBaseline(
          writeDraftKey({
            title: json.post.title,
            content: json.post.content,
            images: json.post.images ?? [],
            files: json.post.files ?? [],
            placeId: json.post.attached_place ? String(json.post.attached_place.content_id) : null,
            courseId: json.post.attached_course?.course_id ?? null
          })
        );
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
        if (!cancelled) setEditLoadError("게시글을 불러오지 못했습니다.");
      })
      .finally(() => {
        if (!cancelled) setLoadingEdit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editParam, isEditing, editReloadNonce]);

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
    if (!boardId || !title.trim() || !content.trim() || uploadingImage || uploadingFile) return;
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
      haptic("success");
      try {
        sessionStorage.setItem(
          COMMUNITY_FLASH_KEY,
          isEditing ? "게시글을 수정했어요" : "게시글을 등록했어요"
        );
      } catch {
        // 저장소를 못 쓰면 토스트만 생략한다.
      }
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

  const uploading = uploadingImage || uploadingFile;
  const canSubmit = !!boardId && !!title.trim() && !!content.trim() && !uploading;

  // 작성 중인 내용이 있는지 — 새 글은 입력 여부, 수정은 불러온 값과 비교한다.
  const isDraftDirty = isEditing
    ? editBaseline !== null &&
      editBaseline !==
        writeDraftKey({
          title,
          content,
          images,
          files,
          placeId: selectedPlace?.id ?? null,
          courseId: selectedCourse?.id ?? null
        })
    : !!title.trim() || !!content.trim() || images.length > 0 || files.length > 0;

  useEffect(() => {
    if (!isDraftDirty) return;
    const warnBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [isDraftDirty]);

  // 지도의 "리뷰 쓰기"로 들어오면 쿼리에 장소 contentId 가 담긴다. 이때 뒤로가기는
  // 커뮤니티가 아니라 그 장소가 열린 지도로 돌려보낸다.
  const goBack = async () => {
    if (isDraftDirty && !(await dialogConfirm("작성 중인 내용이 사라져요. 나갈까요?"))) return;
    if (contentIdParam && !isEditing) {
      router.push(`/map?contentId=${encodeURIComponent(contentIdParam)}`);
      return;
    }
    router.push("/community");
  };

  const writeTopBar = (
    <div className="-mx-2 flex min-h-12 items-center gap-1">
      <button
        type="button"
        onClick={() => void goBack()}
        aria-label="닫기"
        className="text-ink hover:bg-elevated focus-visible:ring-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <X className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
      </button>
      <h1 className="text-ink text-heading min-w-0 flex-1 truncate">
        {isEditing ? "게시글 수정" : "글쓰기"}
      </h1>
      {!editForbidden && !editLoadError && !loadingEdit && (
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit || submitting}
          className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable text-subheading focus-visible:ring-ring disabled:bg-elevated disabled:text-mute mr-2 inline-flex h-11 shrink-0 items-center rounded-full px-5 focus-visible:ring-2 focus-visible:outline-none"
        >
          {uploading ? "업로드 중…" : submitting ? "저장 중…" : isEditing ? "완료" : "등록"}
        </button>
      )}
    </div>
  );

  if (editForbidden) {
    return (
      <div className="mx-auto max-w-3xl space-y-2">
        {writeTopBar}
        <CommunityEmptyState
          tone="error"
          title="본인 글만 수정할 수 있습니다."
          action={
            <button
              type="button"
              onClick={() => router.push("/community")}
              className="bg-surface text-ink pressable focus-visible:ring-ring text-label inline-flex h-11 items-center rounded-xl px-4 font-semibold focus-visible:ring-2 focus-visible:outline-none"
            >
              커뮤니티로 돌아가기
            </button>
          }
        />
      </div>
    );
  }

  // 불러오지 못한 글을 빈 양식으로 열면 그대로 덮어쓸 수 있어 양식 대신 오류를 보여준다.
  if (editLoadError) {
    return (
      <div className="mx-auto max-w-3xl space-y-2">
        {writeTopBar}
        <CommunityContentError
          message={editLoadError}
          onRetry={() => {
            setEditLoadError(null);
            setEditReloadNonce((n) => n + 1);
          }}
        />
      </div>
    );
  }

  if (loadingEdit) {
    return (
      <div className="mx-auto max-w-3xl space-y-2">
        {writeTopBar}
        <div role="status" aria-label="불러오는 중" className="surface-group space-y-4 p-5">
          <div className="skeleton h-11 w-40 rounded-full" />
          <div className="skeleton h-14 w-full rounded-2xl" />
          <div className="skeleton h-56 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const fieldLabel = "text-ink text-label mb-2 block font-semibold";
  const optionalMark = <span className="text-stone font-normal"> · 선택</span>;
  const filledInput =
    "bg-surface text-ink placeholder:text-stone focus-visible:ring-ring w-full rounded-2xl px-4 focus-visible:ring-2 focus-visible:outline-none";
  const pickerPanel =
    "bg-elevated shadow-float absolute bottom-full left-0 z-20 mb-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl";
  const pickerSearch =
    "bg-surface text-ink text-body placeholder:text-stone focus-visible:ring-ring h-11 w-full rounded-xl px-3 focus-visible:ring-2 focus-visible:outline-none";
  const pickerRow =
    "pressable-row hover:bg-elevated-pressed flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left";
  const attachRowButton =
    "pressable-row focus-visible:ring-ring flex min-h-16 w-full items-center gap-3 px-5 py-3 text-left focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset";

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      {writeTopBar}

      {submitError && (
        <div
          role="alert"
          className="text-label flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
          {submitError}
        </div>
      )}

      <section className="surface-group space-y-5 p-5">
        {/* 게시판 선택 */}
        <div>
          <p className={fieldLabel}>게시판</p>
          {selectedBoard && isEditing ? (
            <span className="bg-accent-soft text-accent-soft-foreground text-label inline-flex min-h-11 items-center rounded-full px-4 font-semibold">
              {selectedBoard.board_nm}
            </span>
          ) : (
            <div role="group" aria-label="게시판 선택" className="flex flex-wrap gap-2">
              {boardsFailed && (
                <div role="alert" className="flex flex-wrap items-center gap-2">
                  <span className="text-label text-steel">게시판을 불러오지 못했어요</span>
                  <button
                    type="button"
                    onClick={() => {
                      setBoardsFailed(false);
                      setBoardsReloadNonce((n) => n + 1);
                    }}
                    className="bg-surface text-ink pressable focus-visible:ring-ring text-label inline-flex min-h-11 items-center rounded-full px-4 font-semibold focus-visible:ring-2 focus-visible:outline-none"
                  >
                    다시 시도
                  </button>
                </div>
              )}
              {boards.length === 0 && !boardsFailed && (
                <div role="status" aria-label="게시판 불러오는 중" className="flex gap-2">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="skeleton h-11 w-16 rounded-full" />
                  ))}
                </div>
              )}
              {boards.map((b) => {
                const active = boardId === b.board_id;
                return (
                  <button
                    key={b.board_id}
                    type="button"
                    onClick={() => setBoardId(b.board_id)}
                    aria-pressed={active}
                    className={`pressable text-label focus-visible:ring-ring inline-flex min-h-11 items-center gap-1 rounded-full px-4 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none ${
                      active
                        ? "bg-accent text-accent-foreground"
                        : "bg-surface text-slate hover:bg-elevated-pressed"
                    }`}
                  >
                    {active ? (
                      <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                    ) : null}
                    {b.board_nm}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 제목 */}
        <div>
          <label htmlFor="community-write-title" className={fieldLabel}>
            제목
          </label>
          <input
            id="community-write-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="제목을 입력해주세요"
            maxLength={50}
            className={`${filledInput} text-subheading h-14`}
          />
          <p className="text-stone text-caption tabular mt-1.5 text-right">{title.length}/50</p>
        </div>

        {/* 내용 */}
        <div>
          <label htmlFor="community-write-content" className={fieldLabel}>
            내용
          </label>
          <textarea
            id="community-write-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="여행 후기, 팁, 질문 등 자유롭게 작성해주세요"
            rows={10}
            className={`${filledInput} min-h-60 resize-y py-3.5 text-base leading-7`}
          />
          <p className="text-stone text-caption tabular mt-1.5 text-right">{content.length}자</p>
        </div>
      </section>

      {attachError && (
        <div
          role="alert"
          className="text-label flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
          {attachError}
        </div>
      )}

      {/* 사진 첨부 */}
      {selectedBoard?.allow_image && (
        <section className="surface-group p-5">
          <p className={fieldLabel}>사진{optionalMark}</p>
          <div className="scroll-row -mx-5 gap-2 px-5 pt-1">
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
                className="bg-surface text-steel pressable focus-visible:ring-ring flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
              >
                <Camera className="h-6 w-6" aria-hidden="true" />
                <span className="text-caption tabular font-semibold">
                  {uploadingImage ? "업로드 중" : `${attachmentCount}/${maxAttachments}`}
                </span>
              </button>
            )}
            {images.map((img, i) => (
              <div key={img} className="bg-surface relative h-20 w-20 overflow-hidden rounded-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                  className="absolute top-0 right-0 flex h-11 w-11 items-start justify-end p-1"
                  aria-label={`${i + 1}번째 사진 삭제`}
                >
                  <span className="bg-charcoal/75 flex h-6 w-6 items-center justify-center rounded-full">
                    <X className="text-fixed-white h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                </button>
              </div>
            ))}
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
          <p id="community-attach-image-help" className="text-stone text-caption mt-2">
            {attachmentHelpText}
          </p>
        </section>
      )}

      {/* 파일 첨부 */}
      {selectedBoard?.allow_file && (
        <section className="surface-group p-5">
          <p id="community-attach-file-label" className={fieldLabel}>
            이미지 파일{optionalMark}
          </p>
          <div className="space-y-2">
            {files.map((f, i) => (
              <div
                key={f.url}
                className="bg-surface text-label flex min-h-12 items-center gap-2 rounded-xl pl-4"
              >
                <ImageIcon className="text-steel h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-ink min-w-0 flex-1 truncate font-medium">{f.name}</span>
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
                className="bg-surface text-ink pressable text-label focus-visible:ring-ring flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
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
          <p id="community-attach-file-help" className="text-stone text-caption mt-2">
            {attachmentHelpText}
          </p>
        </section>
      )}

      {/* 장소 · 코스 첨부 */}
      <section className="surface-group divide-hairline-soft divide-y">
        <div className="relative" ref={placePickerRef}>
          {selectedPlace ? (
            <div className="flex min-h-16 items-center gap-3 py-3 pr-2 pl-5">
              {selectedPlace.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedPlace.image}
                  alt=""
                  className="bg-surface h-11 w-11 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <span className="bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-300 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-stone text-caption font-semibold">장소</p>
                <p className="text-ink text-subheading truncate">{selectedPlace.name}</p>
              </div>
              <button
                onClick={() => setSelectedPlace(null)}
                aria-label="장소 첨부 해제"
                className="text-stone hover:text-ink flex min-h-11 min-w-11 shrink-0 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowPlacePicker((v) => !v)}
              type="button"
              aria-expanded={showPlacePicker}
              className={`${attachRowButton} rounded-t-[1.25rem]`}
            >
              <span className="bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-300 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-ink text-subheading min-w-0 flex-1">
                장소 추가<span className="text-stone text-label font-normal"> · 선택</span>
              </span>
              <Plus className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          )}
          {!selectedPlace && showPlacePicker && (
            <div className={`${pickerPanel} left-3`}>
              <div className="p-2">
                <input
                  autoFocus
                  value={placeKeyword}
                  onChange={(e) => setPlaceKeyword(e.target.value)}
                  placeholder="장소 이름 검색"
                  className={pickerSearch}
                />
              </div>
              <div className="max-h-64 overflow-y-auto pb-1">
                {placeSearching && (
                  <p className="text-stone text-label px-3 py-3 text-center font-normal">
                    검색 중…
                  </p>
                )}
                {!placeSearching && placeKeyword.trim() && placeResults.length === 0 && (
                  <p className="text-stone text-label px-3 py-3 text-center font-normal">
                    검색 결과가 없어요
                  </p>
                )}
                {!placeSearching &&
                  placeResults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedPlace(p);
                        setShowPlacePicker(false);
                      }}
                      className={pickerRow}
                    >
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.image}
                          alt=""
                          className="bg-surface h-10 w-10 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="bg-surface text-stone flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                          <MapPin className="h-4 w-4" />
                        </div>
                      )}
                      <p className="text-ink text-body truncate font-medium">{p.name}</p>
                    </button>
                  ))}
              </div>
            </div>
          )}
          {selectedBoard?.rating_yn && selectedPlace && (
            <div className="px-5 pb-3">
              <StarRatingInput label="장소 별점" value={rating} onChange={setRating} />
            </div>
          )}
        </div>

        <div className="relative" ref={coursePickerRef}>
          {selectedCourse ? (
            <div className="flex min-h-16 items-center gap-3 py-3 pr-2 pl-5">
              <span className="bg-navy-50 text-navy-600 dark:bg-navy-900/50 dark:text-navy-300 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <Route className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-stone text-caption font-semibold">코스</p>
                <p className="text-ink text-subheading truncate">{selectedCourse.name}</p>
              </div>
              <button
                onClick={() => setSelectedCourse(null)}
                aria-label="코스 첨부 해제"
                className="text-stone hover:text-ink flex min-h-11 min-w-11 shrink-0 items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowCoursePicker((v) => !v)}
              type="button"
              aria-expanded={showCoursePicker}
              className={`${attachRowButton} rounded-b-[1.25rem]`}
            >
              <span className="bg-navy-50 text-navy-600 dark:bg-navy-900/50 dark:text-navy-300 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <Route className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-ink text-subheading min-w-0 flex-1">
                코스 추가<span className="text-stone text-label font-normal"> · 선택</span>
              </span>
              <Plus className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          )}
          {!selectedCourse && showCoursePicker && (
            <div className={`${pickerPanel} left-3`}>
              <div className="p-2">
                <input
                  autoFocus
                  value={courseKeyword}
                  onChange={(e) => setCourseKeyword(e.target.value)}
                  placeholder="코스 이름 검색"
                  className={pickerSearch}
                />
              </div>
              <div className="max-h-64 overflow-y-auto pb-1">
                {courseSearching && (
                  <p className="text-stone text-label px-3 py-3 text-center font-normal">
                    검색 중…
                  </p>
                )}
                {!courseSearching && courseKeyword.trim() && courseResults.length === 0 && (
                  <p className="text-stone text-label px-3 py-3 text-center font-normal">
                    검색 결과가 없어요
                  </p>
                )}
                {!courseSearching &&
                  courseResults.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setSelectedCourse(c);
                        setShowCoursePicker(false);
                      }}
                      className={pickerRow}
                    >
                      <div className="bg-navy-50 text-navy-600 dark:bg-navy-900/50 dark:text-navy-300 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                        <Route className="h-4 w-4" />
                      </div>
                      <p className="text-ink text-body min-w-0 flex-1 truncate font-medium">
                        {c.name}
                      </p>
                      {c.isMine && (
                        <span className="bg-navy-50 text-navy-700 text-caption shrink-0 rounded-md px-1.5 py-0.5 font-semibold">
                          내 코스
                        </span>
                      )}
                      {c.isLiked && (
                        <Heart
                          className="h-4 w-4 shrink-0 fill-red-500 text-red-500"
                          aria-label="좋아요한 코스"
                        />
                      )}
                    </button>
                  ))}
              </div>
            </div>
          )}
          {selectedBoard?.rating_yn && selectedCourse && (
            <div className="px-5 pb-3">
              <StarRatingInput label="코스 별점" value={courseRating} onChange={setCourseRating} />
            </div>
          )}
        </div>
      </section>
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

  const flashNotice = useCallback((message: string) => {
    setShareNotice(message);
    window.setTimeout(() => setShareNotice(null), 2500);
  }, []);

  // 낙관적 토글 — 누르는 즉시 하트·숫자를 바꾸고, 실패하면 되돌리고 알린다.
  const handleToggleLike = async (e?: React.MouseEvent<HTMLButtonElement>) => {
    if (liking || !post) return;
    const icon = e?.currentTarget.querySelector("svg");
    if (!(await requireLoginOrRedirect(auth?.user, router, `/community/${id}`, dialogConfirm)))
      return;
    const before = { liked: post.liked, like_cnt: post.like_cnt };
    const nextLiked = !before.liked;
    setPost((prev) =>
      prev
        ? {
            ...prev,
            liked: nextLiked,
            like_cnt: Math.max(0, prev.like_cnt + (nextLiked ? 1 : -1))
          }
        : prev
    );
    haptic("tap");
    if (nextLiked) bounceIcon(icon);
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
    } catch {
      setPost((prev) => (prev ? { ...prev, ...before } : prev));
      haptic("error");
      flashNotice("즐겨찾기를 저장하지 못했어요. 다시 눌러 주세요.");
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
      haptic("success");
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

  // 글쓰기에서 막 등록·수정하고 넘어왔으면 완료 토스트를 띄운다.
  useEffect(() => {
    let message: string | null = null;
    try {
      message = sessionStorage.getItem(COMMUNITY_FLASH_KEY);
      if (message) sessionStorage.removeItem(COMMUNITY_FLASH_KEY);
    } catch {
      message = null;
    }
    if (message) {
      const text = message;
      queueMicrotask(() => flashNotice(text));
    }
  }, [flashNotice]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl">
        <DetailTopBar onBack={goBack} />
        <div role="status" aria-label="게시글을 불러오는 중" className="surface-group mt-2 p-5">
          <div aria-hidden="true">
            <div className="skeleton h-3 w-12" />
            <div className="skeleton mt-3 h-6 w-4/5" />
            <div className="mt-5 flex items-center gap-3">
              <div className="skeleton h-10 w-10 rounded-full" />
              <div className="space-y-2">
                <div className="skeleton h-3.5 w-28" />
                <div className="skeleton h-3 w-20" />
              </div>
            </div>
            <div className="mt-6 space-y-2.5">
              <div className="skeleton h-4 w-full" />
              <div className="skeleton h-4 w-5/6" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="mx-auto max-w-3xl">
        <DetailTopBar onBack={goBack} />
        <div className="mt-2">
          <CommunityContentError
            message={error ?? "게시글을 찾을 수 없습니다."}
            onRetry={loadPost}
          />
        </div>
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
      flashNotice("링크를 복사했어요");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      flashNotice("링크를 복사하지 못했어요");
    }
  };

  const goToComments = () => {
    const section = document.getElementById("community-comments-title");
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("community-comment-input")?.focus({ preventScroll: true });
  };

  const commentInputClass =
    "bg-surface text-ink text-body placeholder:text-stone focus-visible:ring-ring min-h-11 w-full rounded-xl px-4 focus-visible:ring-2 focus-visible:outline-none";

  const rowBtn =
    "text-stone hover:text-ink text-label focus-visible:ring-ring min-h-11 rounded-lg px-2 font-semibold focus-visible:ring-2 focus-visible:outline-none";

  return (
    <div className="mx-auto max-w-3xl pb-24 md:pb-28">
      <DetailTopBar onBack={goBack}>
        <button
          type="button"
          onClick={handleShare}
          aria-label="공유하기"
          className="text-ink hover:bg-elevated focus-visible:ring-ring flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <Share2 className="h-5 w-5" aria-hidden="true" />
        </button>
        {post.can_edit && (
          <button
            type="button"
            onClick={() => router.push(`/community/new?edit=${post.id}`)}
            className="text-slate hover:bg-elevated text-label focus-visible:ring-ring inline-flex h-11 items-center gap-1 rounded-full px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            수정
          </button>
        )}
        {post.can_delete && (
          <button
            type="button"
            disabled={deleting}
            onClick={handleDelete}
            className="text-error hover:bg-elevated text-label focus-visible:ring-ring inline-flex h-11 items-center gap-1 rounded-full px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            삭제
          </button>
        )}
        {!post.can_edit && (
          <button
            type="button"
            onClick={handleReportPost}
            className="text-steel hover:bg-elevated text-label focus-visible:ring-ring inline-flex h-11 items-center gap-1 rounded-full px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none"
          >
            <Flag className="h-4 w-4" aria-hidden="true" />
            신고
          </button>
        )}
      </DetailTopBar>
      {shareNotice && (
        <p
          role="status"
          className="bg-charcoal text-fixed-white text-label shadow-float animate-rise fixed top-20 left-1/2 z-50 inline-flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-1.5 rounded-full px-4 py-2.5 font-semibold"
        >
          <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />
          <span className="min-w-0 break-keep">{shareNotice}</span>
        </p>
      )}

      <div className="mt-2 space-y-3">
        {/* Post */}
        <article className="surface-group animate-rise overflow-hidden">
          <header
            className="px-5 pt-5"
            data-speakable="true"
            tabIndex={0}
            aria-label={postMetaSpeech}
            data-speak-text={postMetaSpeech}
          >
            <div aria-hidden="true">
              {post.notice_yn ? (
                <span className="bg-gold-50 text-gold-700 dark:bg-gold-900/40 dark:text-gold-200 text-caption inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold">
                  <Pin className="h-3 w-3" strokeWidth={2.25} />
                  공지
                </span>
              ) : (
                <span
                  className={`text-label font-semibold ${communityBoardToneClass(post.board_nm)}`}
                >
                  {post.board_nm}
                </span>
              )}
              <h1 className="text-ink text-title mt-1.5 [overflow-wrap:anywhere] break-keep">
                {post.title}
              </h1>
              <div className="mt-4 flex items-center gap-3">
                <CommunityAvatar name={postAuthor} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="text-ink text-subheading truncate">{postAuthor}</span>
                    <CommunityLevelBadge
                      level={post.writer_community_level}
                      size="sm"
                      className="shrink-0"
                    />
                  </div>
                  <p className="text-stone text-label tabular mt-0.5 font-normal">
                    <time
                      dateTime={post.created_at}
                      title={formatCommunityDateTime(post.created_at)}
                    >
                      {formatCommunityRelativeTime(post.created_at)}
                    </time>
                    <span className="mx-1">·</span>
                    조회 {post.view_cnt}
                  </p>
                </div>
              </div>
            </div>
          </header>

          <div
            className="px-5 pt-5 pb-5"
            data-speakable="true"
            tabIndex={0}
            aria-label={`본문 내용, ${post.content}`}
          >
            <p
              aria-hidden="true"
              className="text-ink text-base leading-7 [overflow-wrap:anywhere] break-keep whitespace-pre-wrap"
            >
              {post.content}
            </p>

            {post.images.length > 0 && (
              <div className="relative mt-5">
                <div
                  ref={imageScrollRef}
                  className="scroll-row -mx-5 cursor-grab scroll-px-5 gap-2 scroll-smooth px-5 active:cursor-grabbing"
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
                      className={`bg-surface focus-visible:ring-ring relative aspect-[4/3] overflow-hidden rounded-2xl select-none focus-visible:ring-2 focus-visible:outline-none ${
                        post.images.length === 1 ? "w-full" : "w-[85%] sm:w-[22rem]"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img}
                        alt=""
                        draggable={false}
                        className="h-full w-full object-cover select-none"
                      />
                      {post.images.length > 1 && (
                        <span
                          aria-hidden="true"
                          className="bg-charcoal/70 text-fixed-white text-caption tabular absolute right-2.5 bottom-2.5 rounded-full px-2 py-0.5 font-semibold"
                        >
                          {i + 1}/{post.images.length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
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
                      className="bg-surface pressable-row text-label focus-visible:ring-ring flex min-h-12 items-center gap-3 rounded-xl px-4 focus-visible:ring-2 focus-visible:outline-none"
                    >
                      <Paperclip className="text-steel h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="text-ink min-w-0 flex-1 truncate font-medium">{f.name}</span>
                      <Download className="text-steel h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 반응 바 — 즐겨찾기·댓글·공유. 장소 없이 별점만 남은 예전 글은 여기서 별점을 보여준다. */}
          <div className="border-hairline-soft flex items-center gap-2 border-t px-3 py-2.5 sm:px-4">
            {post.rating != null && !post.attached_place && (
              <span className="text-ink text-label tabular inline-flex items-center gap-1 px-2 font-semibold">
                <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
                {post.rating}
              </span>
            )}
            <button
              type="button"
              onClick={handleToggleLike}
              disabled={liking}
              aria-pressed={post.liked}
              aria-label={`즐겨찾기 ${post.liked ? "해제" : "추가"}, 현재 ${post.like_cnt}개`}
              className={`pressable text-label tabular focus-visible:ring-ring inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 font-semibold focus-visible:ring-2 focus-visible:outline-none ${
                post.liked
                  ? "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300"
                  : "bg-surface text-slate"
              }`}
            >
              <Heart
                className={`h-[1.125rem] w-[1.125rem] ${post.liked ? "fill-red-500 text-red-500" : ""}`}
                strokeWidth={2.25}
                aria-hidden="true"
              />
              즐겨찾기 {post.like_cnt}
            </button>
            {post.comment_yn && (
              <button
                type="button"
                onClick={goToComments}
                aria-label={`댓글 ${post.comment_cnt}개, 댓글로 이동`}
                className="bg-surface text-slate pressable text-label tabular focus-visible:ring-ring inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 font-semibold focus-visible:ring-2 focus-visible:outline-none"
              >
                <MessageCircle
                  className="h-[1.125rem] w-[1.125rem]"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
                댓글 {post.comment_cnt}
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              aria-label="이 글 공유하기"
              className="text-steel hover:bg-surface pressable focus-visible:ring-ring ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
            >
              <Share2 className="h-[1.125rem] w-[1.125rem]" strokeWidth={2.25} aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* 이 글의 장소 · 코스 — 판단에 필요한 장소를 크게, 지도로 바로 이어진다. */}
        {(post.attached_place || post.attached_course) && (
          <section
            aria-labelledby="community-related-title"
            className="surface-group animate-rise p-5"
            style={{ "--stagger": 1 } as React.CSSProperties}
          >
            <h2
              id="community-related-title"
              className="text-ink text-heading flex items-center gap-1.5"
            >
              <SymbolIcon name="pin" size={24} />
              {post.attached_place && post.attached_course
                ? "이 글에 나온 장소·코스"
                : post.attached_place
                  ? "이 글에 나온 장소"
                  : "이 글에 나온 코스"}
            </h2>
            <div className="mt-3 space-y-2">
              {post.attached_place && (
                <button
                  type="button"
                  onClick={() => router.push(`/map?contentId=${post.attached_place!.content_id}`)}
                  aria-label={`첨부된 장소, ${post.attached_place.name}${
                    post.rating != null ? `, 별점 ${post.rating}점` : ""
                  }, 지도에서 보기`}
                  data-speakable="true"
                  className="pressable focus-visible:ring-ring block w-full overflow-hidden rounded-2xl text-left focus-visible:ring-2 focus-visible:outline-none"
                >
                  <span
                    className="bg-surface relative block aspect-[2/1] w-full"
                    aria-hidden="true"
                  >
                    {post.attached_place.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={post.attached_place.image}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <span className="bg-brand-50 dark:bg-brand-900/30 absolute inset-0 flex items-center justify-center">
                        <SymbolIcon name="map" size={64} />
                      </span>
                    )}
                    {post.rating != null && (
                      <span className="bg-elevated text-ink text-label tabular shadow-float absolute top-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                        {post.rating}
                      </span>
                    )}
                  </span>
                  <span
                    className="bg-surface flex items-center gap-3 px-4 py-3.5"
                    aria-hidden="true"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="text-ink text-subheading block truncate">
                        {post.attached_place.name}
                      </span>
                      <span className="text-steel text-label mt-0.5 flex items-center gap-1 font-normal">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        접근성 정보·길찾기
                      </span>
                    </span>
                    <span className="bg-accent text-accent-foreground text-label inline-flex h-10 shrink-0 items-center gap-0.5 rounded-xl pr-2.5 pl-3.5 font-semibold">
                      지도에서 보기
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </span>
                </button>
              )}
              {post.attached_course && (
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      buildCourseHrefFromCommunityPost(post.attached_course!.course_id, post.id)
                    )
                  }
                  aria-label={`첨부된 코스, ${post.attached_course.course_nm}${
                    post.course_rating != null ? `, 별점 ${post.course_rating}점` : ""
                  }, 코스 상세보기`}
                  data-speakable="true"
                  className="bg-surface pressable-row focus-visible:ring-ring flex min-h-16 w-full items-center gap-3 rounded-2xl p-3 text-left focus-visible:ring-2 focus-visible:outline-none"
                >
                  <span className="bg-elevated flex h-12 w-12 shrink-0 items-center justify-center rounded-xl">
                    <SymbolIcon name="compass" size={32} />
                  </span>
                  <span className="min-w-0 flex-1" aria-hidden="true">
                    <span className="text-ink text-subheading line-clamp-1">
                      {post.attached_course.course_nm}
                    </span>
                    <span className="text-steel text-label mt-0.5 flex items-center gap-1.5 font-normal">
                      <Route className="h-3.5 w-3.5" />
                      코스
                      {post.course_rating != null && (
                        <>
                          <span>·</span>
                          <span className="text-ink tabular inline-flex items-center gap-0.5 font-semibold">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                            {post.course_rating}
                          </span>
                        </>
                      )}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-steel text-label inline-flex shrink-0 items-center gap-0.5 font-semibold"
                  >
                    <span className="hidden sm:inline">코스 상세보기</span>
                    <ChevronRight className="h-5 w-5" />
                  </span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Reply */}
        {post.reply_yn && (
          <section
            className="surface-group animate-rise p-5"
            style={{ "--stagger": 1 } as React.CSSProperties}
          >
            <h2 className="text-ink text-heading flex items-center gap-2">
              <span className="bg-accent-soft text-accent-soft-foreground flex h-7 w-7 items-center justify-center rounded-full">
                <CornerDownRight className="h-4 w-4" aria-hidden="true" />
              </span>
              답변
            </h2>

            {replyError && (
              <p role="alert" className="text-error text-label mt-3 font-normal">
                {replyError}
              </p>
            )}

            {post.reply && !replyEditing ? (
              <div className="bg-surface mt-3 rounded-2xl p-4">
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                    <span className="text-ink text-label font-semibold">
                      {formatCommunityAuthorName(post.reply.writer_nm)}
                    </span>
                    <span className="text-stone text-caption tabular">
                      {formatCommunityDate(post.reply.updated_at)}
                    </span>
                  </div>
                  {post.can_manage_reply && (
                    <div className="-my-2 -mr-2 flex shrink-0 items-center">
                      <button onClick={startReplyEdit} className={rowBtn}>
                        수정
                      </button>
                      <button onClick={handleReplyDelete} className={`${rowBtn} hover:text-error`}>
                        삭제
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-ink text-body break-keep whitespace-pre-wrap">
                  {post.reply.content}
                </p>
              </div>
            ) : post.can_manage_reply ? (
              <div className="mt-3 space-y-2">
                <textarea
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="답변을 입력하세요"
                  aria-label="답변을 입력하세요"
                  rows={4}
                  className={`${commentInputClass} py-3`}
                />
                <div className="flex justify-end gap-2">
                  {replyEditing && (
                    <button
                      type="button"
                      className="bg-surface text-ink pressable text-label h-11 rounded-xl px-4 font-semibold"
                      onClick={() => {
                        setReplyEditing(false);
                        setReplyDraft("");
                        setReplyError(null);
                      }}
                    >
                      취소
                    </button>
                  )}
                  <button
                    type="button"
                    className="bg-accent text-accent-foreground hover:bg-accent-hover pressable text-label h-11 rounded-xl px-5 font-semibold disabled:opacity-40"
                    disabled={!replyDraft.trim() || replySubmitting}
                    onClick={replyEditing ? handleReplyUpdate : handleReplyCreate}
                  >
                    {replyEditing ? "저장" : "등록"}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-stone text-label mt-3 font-normal">등록된 답변이 없습니다.</p>
            )}
          </section>
        )}

        {/* Comments */}
        {post.comment_yn && (
          <section
            className="surface-group animate-rise pt-5"
            style={{ "--stagger": 2 } as React.CSSProperties}
            aria-labelledby="community-comments-title"
          >
            <h2 id="community-comments-title" className="text-ink text-heading px-5">
              댓글 <span className="text-accent tabular">{post.comment_cnt}</span>
            </h2>

            {commentError && (
              <p role="alert" className="text-error text-label mt-2 px-5 font-normal">
                {commentError}
              </p>
            )}

            <div className="pt-1 pb-2">
              {commentsLoading && (
                <div role="status" aria-label="댓글을 불러오는 중" className="space-y-5 px-5 py-4">
                  {[0, 1].map((i) => (
                    <div key={i} className="flex gap-3" aria-hidden="true">
                      <div className="skeleton h-8 w-8 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <div className="skeleton h-3.5 w-28" />
                        <div className="skeleton h-4 w-3/4" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {!commentsLoading && commentsError && (
                <div className="px-5 py-4">
                  <p role="alert" className="text-error text-label font-normal">
                    {commentsError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void loadComments()}
                    className="bg-surface text-ink pressable text-label mt-2 h-11 rounded-xl px-4 font-semibold"
                  >
                    다시 시도
                  </button>
                </div>
              )}
              {!commentsLoading && !commentsError && comments.length === 0 && (
                <EmptyState
                  compact
                  visual="chat"
                  title="아직 댓글이 없어요"
                  description="궁금한 점이나 다녀온 경험을 첫 댓글로 남겨 보세요."
                />
              )}
              {!commentsLoading && !commentsError && comments.length > 0 && (
                <ul className="divide-hairline-soft divide-y">
                  {comments.map((c) => {
                    const commentAuthor = formatCommunityAuthorName(c.author_nickname);
                    return (
                      <li
                        key={c.id}
                        className="flex gap-3 px-5 py-4"
                        data-speakable="true"
                        tabIndex={0}
                        aria-label={buildCommunityMetaSpeech({
                          level: formatCommunityLevelForSpeech(c.author_community_level),
                          author: commentAuthor,
                          createdAt: c.created_at,
                          extra: [c.content]
                        })}
                      >
                        <CommunityAvatar name={commentAuthor} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div
                              aria-hidden="true"
                              className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5"
                            >
                              <span className="text-ink text-label truncate font-semibold">
                                {commentAuthor}
                              </span>
                              <CommunityLevelBadge
                                level={c.author_community_level}
                                size="sm"
                                showLabel={false}
                              />
                              <time
                                className="text-stone text-caption tabular"
                                dateTime={c.created_at}
                                title={formatCommunityDateTime(c.created_at)}
                              >
                                {formatCommunityRelativeTime(c.created_at)}
                              </time>
                            </div>
                            {editingCommentId !== c.id && (
                              <div className="-mt-3 -mr-2 flex shrink-0 items-center">
                                {c.can_edit ? (
                                  <>
                                    <button onClick={() => startEditComment(c)} className={rowBtn}>
                                      수정
                                    </button>
                                    <button
                                      onClick={() => handleCommentDelete(c.id)}
                                      className={`${rowBtn} hover:text-error`}
                                    >
                                      삭제
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    onClick={() => handleCommentReport(c.id)}
                                    className={`${rowBtn} hover:text-error`}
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
                                onKeyDown={(e) =>
                                  e.key === "Enter" &&
                                  !e.nativeEvent.isComposing &&
                                  saveEditComment()
                                }
                                aria-label="댓글 수정"
                                className={`${commentInputClass} flex-1`}
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="bg-accent text-accent-foreground pressable text-label h-11 flex-1 rounded-xl px-4 font-semibold sm:flex-none"
                                  onClick={saveEditComment}
                                >
                                  저장
                                </button>
                                <button
                                  type="button"
                                  className="bg-surface text-ink pressable text-label h-11 flex-1 rounded-xl px-4 font-semibold sm:flex-none"
                                  onClick={() => setEditingCommentId(null)}
                                >
                                  취소
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p
                              aria-hidden="true"
                              className="text-ink text-body mt-1 [overflow-wrap:anywhere] break-keep whitespace-pre-wrap"
                            >
                              {c.content}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        )}
      </div>

      {/* 하단 고정 반응/댓글 바 — 모바일은 하단 탭 바로 위, 데스크톱은 화면 맨 아래 */}
      <div className="fixed inset-x-0 bottom-[calc(4.0625rem+env(safe-area-inset-bottom))] z-40 md:bottom-0">
        <div
          aria-hidden="true"
          className="from-canvas pointer-events-none h-4 bg-gradient-to-t to-transparent"
        />
        <div className="bg-elevated border-hairline-soft border-t md:pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-2 md:px-6">
            <button
              type="button"
              onClick={handleToggleLike}
              disabled={liking}
              aria-pressed={post.liked}
              aria-label={`즐겨찾기 ${post.liked ? "해제" : "추가"}, 현재 ${post.like_cnt}개`}
              className={`pressable focus-visible:ring-ring flex h-11 shrink-0 items-center gap-1 rounded-full px-2.5 focus-visible:ring-2 focus-visible:outline-none ${
                post.liked ? "text-red-600" : "text-steel"
              }`}
            >
              <Heart
                className={`h-6 w-6 ${post.liked ? "fill-red-500 text-red-500" : ""}`}
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="text-label tabular font-semibold">{post.like_cnt}</span>
            </button>
            {post.comment_yn ? (
              <>
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && !e.nativeEvent.isComposing && handleCommentSubmit()
                  }
                  id="community-comment-input"
                  placeholder="댓글을 입력하세요"
                  aria-label="댓글을 입력하세요"
                  className="bg-surface text-ink text-body placeholder:text-stone focus-visible:ring-ring h-11 min-w-0 flex-1 rounded-full px-4 focus-visible:ring-2 focus-visible:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCommentSubmit}
                  disabled={!commentInput.trim() || commentSubmitting}
                  aria-label="댓글 등록"
                  className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed pressable focus-visible:ring-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none disabled:opacity-35"
                >
                  <ArrowUp className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleShare}
                className="bg-surface text-ink pressable text-label ml-auto inline-flex h-11 items-center gap-1.5 rounded-xl px-4 font-semibold"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                공유하기
              </button>
            )}
          </div>
        </div>
      </div>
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
