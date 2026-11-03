"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Accessibility,
  ChevronRight,
  FileText,
  Heart,
  MapPin,
  Megaphone,
  MessageCircle,
  Route,
  Settings,
  Sparkles,
  UserRound,
  type LucideIcon
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { fetchMyPlaceLikes } from "@/lib/supabase/place-likes";
import { fetchMyCourseLikes } from "@/lib/supabase/course-likes";
import { formatCoursePeriod } from "@/lib/supabase/course-period";
import { fetchMyCourses, courseDurationLabel, isCoursePublic } from "@/lib/supabase/courses";
import { fetchMyReports, REPORT_STATUS_LABELS } from "@/lib/supabase/reports";
import { fetchMyPosts } from "@/lib/supabase/community";
import {
  ageGroupToLabel,
  genderToLabel,
  type TourismMyCourse,
  type DbPlaceReport,
  type DbCommunityPost,
  type LikedPlace,
  type LikedCourse
} from "@/lib/supabase/types";
import {
  COMMUNITY_MAX_LEVEL,
  getCommunityLevelMeta,
  nextLevelThreshold
} from "@/lib/community/levels";
import { CommunityLevelBadge } from "@/components/community/CommunityLevelBadge";
import { Badge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";

type TabKey = "likes" | "courses" | "posts" | "reports";

export default function MyPage() {
  const { user, member, preferences, loading: authLoading, refreshMember } = useAuth();

  const gender = member ? (genderToLabel(member.gender) as "남성" | "여성" | "비공개") : "비공개";
  const age = member ? ageGroupToLabel(member.age_group) : "비공개";
  const access = preferences?.accessibility_needs ?? [];
  const themes = preferences?.theme_preferences ?? [];

  const [activeTab, setActiveTab] = useState<TabKey>("likes");
  const [likesSubTab, setLikesSubTab] = useState<"places" | "courses">("places");
  const [likedPlaces, setLikedPlaces] = useState<LikedPlace[]>([]);
  const [likedCourses, setLikedCourses] = useState<LikedCourse[]>([]);
  const [myCourses, setMyCourses] = useState<TourismMyCourse[]>([]);
  const [myPosts, setMyPosts] = useState<DbCommunityPost[]>([]);
  const [reports, setReports] = useState<DbPlaceReport[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [pointEvents, setPointEvents] = useState<
    { id: number; amount: number; reason_label: string; created_at: string }[]
  >([]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    try {
      // 하나 실패해도 나머지가 비지 않도록 개별 settled 처리
      // (이전 Promise.all 은 좋아요/게시글 등 한 건 실패 시 내 코스까지 전부 버림)
      const settled = await Promise.allSettled([
        fetchMyPlaceLikes(user.id),
        fetchMyCourseLikes(user.id),
        fetchMyCourses(user.id),
        fetchMyPosts(user.id),
        fetchMyReports(user.id),
        fetch("/api/community/points?limit=8").then((r) => r.json().catch(() => ({}))),
        refreshMember()
      ]);

      const value = <T,>(i: number, fallback: T): T =>
        settled[i]?.status === "fulfilled"
          ? (settled[i] as PromiseFulfilledResult<T>).value
          : fallback;

      setLikedPlaces(value(0, []));
      setLikedCourses(value(1, []));
      setMyCourses(value(2, []));
      setMyPosts(value(3, []));
      setReports(value(4, []));
      const pointsRes = value(5, {} as { items?: typeof pointEvents });
      setPointEvents(pointsRes.items ?? []);
    } finally {
      setDataLoading(false);
    }
  }, [user, refreshMember]);

  useEffect(() => {
    if (user) queueMicrotask(() => void loadData());
  }, [user, loadData]);

  const level = member?.community_level ?? 1;
  const levelMeta = getCommunityLevelMeta(level);
  const points = member?.community_points ?? 0;
  const nextLevelAt = nextLevelThreshold(level);
  const progressPct =
    nextLevelAt == null ? 100 : Math.min(100, Math.round((points / nextLevelAt) * 100));

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "likes", label: "즐겨찾기", count: likedPlaces.length + likedCourses.length },
    { key: "courses", label: "내 코스", count: myCourses.length },
    { key: "posts", label: "내 글", count: myPosts.length },
    { key: "reports", label: "제보 이력", count: reports.length }
  ];

  if (authLoading) {
    return <MyPageSkeleton />;
  }

  const nickname = member?.nickname ?? "회원";
  const profileMeta = [gender !== "비공개" ? gender : null, age !== "비공개" ? age : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* 프로필 — 평면 헤더: 아바타 · 닉네임 · 메타 · 편집 */}
      <section aria-label="내 프로필" className="flex items-center gap-4">
        <div className="border-hairline bg-surface text-steel flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border">
          {member?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={member.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <UserRound className="h-8 w-8" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-ink truncate text-xl leading-tight font-bold">{nickname}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <CommunityLevelBadge level={level} size="sm" />
            {profileMeta && <span className="text-stone text-[13px]">{profileMeta}</span>}
          </div>
        </div>
        <Link
          href="/mypage/settings"
          className="border-hairline text-ink hover:bg-surface focus-visible:ring-ring inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]"
        >
          프로필 편집
        </Link>
      </section>

      {/* 커뮤니티 점수 — 카드 하나, 내부는 hairline 구분 */}
      <section aria-labelledby="mypage-points" className="border-hairline rounded-2xl border p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="mypage-points" className="text-steel text-sm font-medium">
            커뮤니티 점수
          </h2>
          <p className="text-stone text-xs">
            {level >= COMMUNITY_MAX_LEVEL
              ? `최고 등급 ${levelMeta.label}`
              : `다음 등급까지 ${Math.max(0, (nextLevelAt ?? 0) - points)}P`}
          </p>
        </div>
        <p className="text-ink mt-1 text-2xl font-bold tabular-nums">
          {points.toLocaleString("ko-KR")}
          <span className="text-steel ml-0.5 text-base font-semibold">P</span>
        </p>
        <div
          className="bg-surface mt-3 h-1.5 w-full overflow-hidden rounded-full"
          role="progressbar"
          aria-label="다음 등급까지 진행률"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
        >
          <div className="bg-accent h-full rounded-full" style={{ width: `${progressPct}%` }} />
        </div>
        {pointEvents.length > 0 && (
          <ul className="divide-hairline border-hairline mt-4 divide-y border-t">
            {pointEvents.slice(0, 3).map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="text-steel truncate">{ev.reason_label}</span>
                <span className="text-accent-soft-foreground shrink-0 font-semibold tabular-nums">
                  +{ev.amount}P
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 여행 설정 — 설정 목록 행 */}
      <section aria-labelledby="mypage-prefs">
        <h2 id="mypage-prefs" className="text-ink mb-2 text-lg font-semibold">
          여행 설정
        </h2>
        <ul className="border-hairline divide-hairline divide-y overflow-hidden rounded-2xl border">
          <li>
            <SettingsRow
              href="/mypage/settings/accessibility"
              icon={Accessibility}
              label="여행 접근성"
              value={summarizeList(access, "선택 안 함")}
            />
          </li>
          <li>
            <SettingsRow
              href="/mypage/settings/themes"
              icon={Sparkles}
              label="선호 테마"
              value={summarizeList(themes, "선택 안 함")}
            />
          </li>
          <li>
            <SettingsRow href="/mypage/settings" icon={Settings} label="계정 · 화면 설정" />
          </li>
        </ul>
      </section>

      {/* 내 활동 */}
      <section aria-labelledby="mypage-activity" className="space-y-4">
        <h2 id="mypage-activity" className="sr-only">
          내 활동
        </h2>
        <Tabs
          items={tabs}
          value={activeTab}
          onValueChange={(key) => setActiveTab(key as TabKey)}
          className="-mx-4 px-2 md:mx-0 md:px-0"
        />

        {dataLoading && <ListSkeleton />}

        {!dataLoading && activeTab === "likes" && (
          <div className="space-y-3">
            <div
              className="bg-surface inline-flex gap-1 rounded-full p-1"
              role="group"
              aria-label="즐겨찾기 종류"
            >
              {[
                { key: "places" as const, label: "장소", count: likedPlaces.length },
                { key: "courses" as const, label: "코스", count: likedCourses.length }
              ].map(({ key, label, count }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={likesSubTab === key}
                  onClick={() => setLikesSubTab(key)}
                  className={`flex h-9 items-center gap-1 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                    likesSubTab === key
                      ? "bg-background text-ink shadow-sm"
                      : "text-steel hover:text-ink"
                  }`}
                >
                  {label}
                  <span className="text-stone tabular-nums">{count}</span>
                </button>
              ))}
            </div>

            {likesSubTab === "places" &&
              (likedPlaces.length === 0 ? (
                <EmptyState
                  icon={MapPin}
                  message="즐겨찾기한 장소가 없어요"
                  action={{ href: "/map", label: "지도에서 찾기" }}
                />
              ) : (
                <ul className="divide-hairline divide-y">
                  {likedPlaces.map((place) => (
                    <li key={place.like_id}>
                      <ListRow
                        href={`/map?contentId=${encodeURIComponent(place.contentid)}`}
                        image={place.firstimage}
                        fallbackIcon={MapPin}
                        title={place.title}
                        meta={place.addr1 || "주소 정보 없음"}
                      />
                    </li>
                  ))}
                </ul>
              ))}

            {likesSubTab === "courses" &&
              (likedCourses.length === 0 ? (
                <EmptyState
                  icon={Route}
                  message="즐겨찾기한 코스가 없어요"
                  action={{ href: "/course", label: "코스 둘러보기" }}
                />
              ) : (
                <ul className="divide-hairline divide-y">
                  {likedCourses.map((course) => (
                    <li key={course.like_id}>
                      <ListRow
                        href={`/course/${course.course_id}`}
                        fallbackIcon={Route}
                        title={course.title}
                        meta={formatCoursePeriod(course.startdate, course.enddate) ?? "일정 미정"}
                      />
                    </li>
                  ))}
                </ul>
              ))}
          </div>
        )}

        {!dataLoading &&
          activeTab === "courses" &&
          (myCourses.length === 0 ? (
            <EmptyState
              icon={Route}
              message="만든 코스가 없어요"
              action={{ href: "/course", label: "코스 만들기" }}
            />
          ) : (
            <ul className="divide-hairline divide-y">
              {myCourses.map((course) => {
                const thumb = course.places.find((p) => p.firstimage)?.firstimage;
                const meta = [
                  courseDurationLabel(course),
                  course.place_count > 0 ? `장소 ${course.place_count}곳` : "장소 없음",
                  isCoursePublic(course) ? "공개" : "비공개"
                ].join(" · ");
                return (
                  <li key={course.course_id}>
                    <ListRow
                      href={`/course/${course.course_id}`}
                      image={thumb}
                      fallbackIcon={Route}
                      title={course.course_nm}
                      meta={meta}
                    />
                  </li>
                );
              })}
            </ul>
          ))}

        {!dataLoading &&
          activeTab === "posts" &&
          (myPosts.length === 0 ? (
            <EmptyState
              icon={FileText}
              message="작성한 글이 없어요"
              action={{ href: "/community", label: "커뮤니티 가기" }}
            />
          ) : (
            <ul className="divide-hairline divide-y">
              {myPosts.map((post) => (
                <li key={post.id}>
                  <Link
                    href={`/community/${post.id}`}
                    className="hover:bg-surface-soft -mx-2 flex min-h-[64px] flex-col justify-center gap-1 rounded-xl px-2 py-3 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge tone="brand" shape="tag" className="shrink-0">
                        {post.post_type}
                      </Badge>
                      <h3 className="text-ink truncate text-[15px] font-semibold">{post.title}</h3>
                    </div>
                    <div className="text-stone flex items-center gap-3 text-xs">
                      <span>{new Date(post.created_at).toLocaleDateString("ko-KR")}</span>
                      <span className="flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="sr-only">좋아요</span>
                        {post.like_count}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="sr-only">댓글</span>
                        {post.comment_count}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ))}

        {!dataLoading &&
          activeTab === "reports" &&
          (reports.length === 0 ? (
            <EmptyState icon={Megaphone} message="제보 이력이 없어요" />
          ) : (
            <ul className="divide-hairline divide-y">
              {reports.map((report) => (
                <li key={report.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="mb-1 flex min-w-0 items-center gap-2">
                      <span className="text-ink truncate text-[15px] font-semibold">
                        {report.target_name}
                      </span>
                      <Badge
                        tone={report.status === "approved" ? "brand" : "warn"}
                        className="shrink-0"
                      >
                        {REPORT_STATUS_LABELS[report.status]}
                      </Badge>
                    </div>
                    <p className="text-steel truncate text-sm">{report.content}</p>
                    <p className="text-stone mt-1 text-xs">
                      {new Date(report.created_at).toLocaleDateString("ko-KR")}
                    </p>
                  </div>
                  {report.points_awarded > 0 && (
                    <div className="text-accent-soft-foreground shrink-0 text-sm font-bold tabular-nums">
                      +{report.points_awarded}P
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ))}
      </section>
    </div>
  );
}

/** "휠체어, 유모차, 시각" → "휠체어 외 2" */
function summarizeList(items: string[], empty: string) {
  if (items.length === 0) return empty;
  if (items.length === 1) return items[0];
  return `${items[0]} 외 ${items.length - 1}`;
}

function SettingsRow({
  href,
  icon: Icon,
  label,
  value
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  value?: string;
}) {
  return (
    <Link
      href={href}
      className="hover:bg-surface-soft active:bg-surface focus-visible:ring-ring flex min-h-14 items-center gap-3 px-4 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
    >
      <Icon className="text-steel h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="text-ink flex-1 text-[15px] font-medium">{label}</span>
      {value && <span className="text-stone max-w-[45%] truncate text-sm">{value}</span>}
      <ChevronRight className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}

function ListRow({
  href,
  image,
  fallbackIcon: Icon,
  title,
  meta
}: {
  href: string;
  image?: string | null;
  fallbackIcon: LucideIcon;
  title: string;
  meta: string;
}) {
  return (
    <Link
      href={href}
      className="hover:bg-surface-soft -mx-2 flex min-h-[72px] items-center gap-3 rounded-xl px-2 py-3 transition-colors"
    >
      <div className="bg-surface text-stone flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-full w-full object-cover" />
        ) : (
          <Icon className="h-5 w-5" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-ink truncate text-[15px] font-semibold">{title}</h3>
        <p className="text-stone mt-0.5 truncate text-[13px]">{meta}</p>
      </div>
      <ChevronRight className="text-stone h-4 w-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}

function EmptyState({
  icon: Icon,
  message,
  action
}: {
  icon: LucideIcon;
  message: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <span className="bg-surface text-stone flex h-12 w-12 items-center justify-center rounded-full">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="text-steel text-sm">{message}</p>
      {action && (
        <Link
          href={action.href}
          className="border-hairline text-ink hover:bg-surface inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="animate-pulse space-y-1" role="status" aria-label="불러오는 중">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3">
          <div className="bg-surface h-12 w-12 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <div className="bg-surface h-4 w-2/3 rounded-md" />
            <div className="bg-surface h-3 w-1/3 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

function MyPageSkeleton() {
  return (
    <div
      className="mx-auto max-w-3xl animate-pulse space-y-8"
      role="status"
      aria-label="불러오는 중"
    >
      <div className="flex items-center gap-4">
        <div className="bg-surface h-16 w-16 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="bg-surface h-5 w-32 rounded-md" />
          <div className="bg-surface h-4 w-20 rounded-md" />
        </div>
      </div>
      <div className="bg-surface h-28 rounded-2xl" />
      <div className="bg-surface h-44 rounded-2xl" />
    </div>
  );
}
