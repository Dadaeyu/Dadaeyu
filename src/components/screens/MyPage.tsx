"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CircleX,
  ChevronRight,
  Clock,
  Heart,
  MapPin,
  MessageCircle,
  Route,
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
  COMMUNITY_LEVEL_THRESHOLDS,
  COMMUNITY_MAX_LEVEL,
  getCommunityLevelMeta,
  nextLevelThreshold
} from "@/lib/community/levels";
import { CommunityLevelBadge } from "@/components/community/CommunityLevelBadge";
import { Badge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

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
  // 불러오기에 실패한 탭. 빈 목록("없어요")과 구분해서 다시 시도를 보여준다.
  const [failedTabs, setFailedTabs] = useState<ReadonlySet<TabKey>>(new Set());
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

      const rejected = (i: number) => settled[i]?.status === "rejected";
      const failed = new Set<TabKey>();
      if (rejected(0) || rejected(1)) failed.add("likes");
      if (rejected(2)) failed.add("courses");
      if (rejected(3)) failed.add("posts");
      if (rejected(4)) failed.add("reports");
      setFailedTabs(failed);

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
  // 현재 등급 구간 안에서의 진행률(이전 등급 기준점 → 다음 등급 기준점)
  const levelFloor = level > 1 ? (COMMUNITY_LEVEL_THRESHOLDS[level - 2] ?? 0) : 0;
  const progressPct =
    nextLevelAt == null
      ? 100
      : Math.min(
          100,
          Math.max(0, Math.round(((points - levelFloor) / (nextLevelAt - levelFloor)) * 100))
        );
  const nextLevelMeta = level < COMMUNITY_MAX_LEVEL ? getCommunityLevelMeta(level + 1) : null;

  const tabs: { key: TabKey; label: string; count: number; icon: SymbolIconName }[] = [
    {
      key: "likes",
      label: "즐겨찾기",
      count: likedPlaces.length + likedCourses.length,
      icon: "heart"
    },
    { key: "courses", label: "내 코스", count: myCourses.length, icon: "compass" },
    { key: "posts", label: "내 글", count: myPosts.length, icon: "memo" },
    { key: "reports", label: "제보 이력", count: reports.length, icon: "megaphone" }
  ];

  if (authLoading) {
    return <MyPageSkeleton />;
  }

  // 세션이 만료된 채 화면에 남은 경우(보통은 proxy 가 로그인으로 보낸다)
  if (!user) {
    return (
      <div className="mx-auto max-w-3xl">
        <h1 className="text-title text-ink px-1 pt-1 pb-3">마이페이지</h1>
        <section className="surface-group animate-rise">
          <EmptyState
            visual="mascot"
            title="로그인하고 내 여행을 모아 보세요"
            description="즐겨찾기한 장소와 코스, 내가 만든 코스와 글을 한곳에서 볼 수 있어요"
            action={
              <div className="flex w-[17rem] max-w-full flex-col gap-2">
                <Button asChild variant="accent" size="xl">
                  <Link href="/login?next=%2Fmypage">로그인</Link>
                </Button>
                <Button asChild variant="tonal" size="xl">
                  <Link href="/signup?next=%2Fmypage">회원가입</Link>
                </Button>
              </div>
            }
          />
        </section>
      </div>
    );
  }

  const nickname = member?.nickname ?? "회원";
  const profileMeta = [gender !== "비공개" ? gender : null, age !== "비공개" ? age : null]
    .filter(Boolean)
    .join(" · ");
  const pointsToNext = Math.max(0, (nextLevelAt ?? 0) - points);

  return (
    // 데스크톱(lg): 왼쪽 프로필·점수·설정(고정) + 오른쪽 내 활동
    <div className="mx-auto max-w-3xl space-y-3 lg:grid lg:max-w-6xl lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
      <div className="sticky-side min-w-0 space-y-3">
        {/* 프로필 — 큰 프로필 행 전체가 프로필 편집으로 이어진다 */}
        <section aria-label="내 프로필" className="animate-rise">
          <Link
            href="/mypage/settings"
            aria-label={`${nickname} 프로필 편집`}
            className="pressable focus-visible:ring-ring -mx-1 flex items-center gap-4 rounded-2xl px-1 py-3 focus-visible:ring-2 focus-visible:outline-none"
          >
            <div className="bg-accent-soft text-accent-soft-foreground flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full">
              {member?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={member.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserRound className="h-8 w-8" strokeWidth={2} aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-title text-ink truncate">{nickname}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <CommunityLevelBadge level={level} size="sm" />
                {profileMeta && <span className="text-label text-stone">{profileMeta}</span>}
              </div>
            </div>
            <span className="text-label text-steel flex shrink-0 items-center gap-0.5">
              편집
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </Link>
        </section>

        {/* 커뮤니티 점수 카드 — 코인 + 현재 등급 구간 진행률 */}
        <section
          aria-labelledby="mypage-points"
          className="surface-group animate-rise p-5"
          style={{ "--stagger": 1 } as React.CSSProperties}
        >
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 id="mypage-points" className="text-label text-steel font-semibold">
                커뮤니티 점수
              </h2>
              <p className="text-display text-ink tabular mt-1">
                {points.toLocaleString("ko-KR")}
                <span className="text-heading text-steel ml-0.5">P</span>
              </p>
            </div>
            <span className="bg-surface flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
              <SymbolIcon name="coin" size={28} />
            </span>
          </div>

          <div className="bg-surface mt-4 rounded-2xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="text-label text-ink flex items-center gap-1.5 font-semibold whitespace-nowrap">
                <SymbolIcon name="trophy" size={20} />
                <span>
                  Lv.<span className="tabular">{level}</span> {levelMeta.label}
                </span>
              </span>
              {nextLevelMeta && (
                <span className="text-caption text-stone whitespace-nowrap">
                  다음 Lv.<span className="tabular">{level + 1}</span> {nextLevelMeta.label}
                </span>
              )}
            </div>
            <div
              className="bg-hairline-soft mt-2.5 h-2.5 w-full overflow-hidden rounded-full"
              role="progressbar"
              aria-label="다음 등급까지 진행률"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPct}
            >
              <div
                className="bg-accent h-full rounded-full transition-[width] duration-700 ease-out"
                style={{ width: `${Math.max(progressPct, 4)}%` }}
              />
            </div>
            <p className="text-label text-steel mt-2">
              {level >= COMMUNITY_MAX_LEVEL ? (
                `최고 등급 ${levelMeta.label}이에요`
              ) : (
                <>
                  다음 등급까지{" "}
                  <span className="text-ink tabular font-semibold">
                    {pointsToNext.toLocaleString("ko-KR")}P
                  </span>
                </>
              )}
            </p>
          </div>

          {pointEvents.length > 0 && (
            <ul className="divide-hairline-soft mt-2 divide-y">
              {pointEvents.slice(0, 3).map((ev) => (
                <li key={ev.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="text-body text-slate truncate">{ev.reason_label}</span>
                  <span className="text-subheading text-accent tabular shrink-0">
                    +{ev.amount}P
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 여행 설정 — 틴트 아이콘 메뉴 행 */}
        <section
          aria-labelledby="mypage-prefs"
          className="surface-group animate-rise py-2"
          style={{ "--stagger": 2 } as React.CSSProperties}
        >
          <h2 id="mypage-prefs" className="text-heading text-ink px-5 pt-3 pb-1">
            설정
          </h2>
          <ul>
            <li>
              <SettingsRow
                href="/mypage/settings/accessibility"
                icon="wheelchair"
                label="여행 접근성"
                value={summarizeList(access, "선택 안 함")}
              />
            </li>
            <li>
              <SettingsRow
                href="/mypage/settings/themes"
                icon="sparkles"
                label="선호 테마"
                value={summarizeList(themes, "선택 안 함")}
              />
            </li>
            <li>
              <SettingsRow href="/mypage/settings/display" icon="gear" label="화면 설정" />
            </li>
            <li>
              <SettingsRow href="/mypage/settings/account" icon="lock" label="계정 관리" />
            </li>
          </ul>
        </section>
      </div>

      {/* 내 활동 목록 */}
      <section
        id="mypage-activity"
        aria-labelledby="mypage-activity-title"
        className="surface-group animate-rise scroll-mt-20 overflow-hidden"
        style={{ "--stagger": 3 } as React.CSSProperties}
      >
        <h2 id="mypage-activity-title" className="text-heading text-ink px-5 pt-5">
          내 활동
        </h2>
        {/* 숫자 타일 = 탭. 선택된 타일은 채운 배경으로 구분 */}
        <div role="group" aria-label="내 활동 종류" className="grid grid-cols-4 gap-1.5 px-3 pt-3">
          {tabs.map(({ key, label, count, icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTab(key)}
                className={`pressable focus-visible:ring-ring flex min-h-[5.75rem] flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                  active
                    ? "bg-accent-soft text-accent-soft-foreground"
                    : "text-steel hover:bg-surface"
                }`}
              >
                <SymbolIcon
                  name={icon}
                  size={30}
                  className={`mb-0.5 transition-transform duration-300 ${active ? "scale-110" : ""}`}
                />
                <span className={`text-heading tabular ${active ? "" : "text-ink"}`}>
                  {dataLoading ? (
                    <span
                      className="skeleton inline-block h-5 w-5 align-middle"
                      aria-hidden="true"
                    />
                  ) : failedTabs.has(key) ? (
                    "–"
                  ) : (
                    count
                  )}
                </span>
                <span className={`text-caption whitespace-nowrap ${active ? "font-bold" : ""}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-5 pt-3 pb-3">
          {dataLoading && <ListSkeleton />}

          {!dataLoading && failedTabs.has(activeTab) && (
            <EmptyState
              compact
              visual="warning"
              title="목록을 불러오지 못했어요"
              description="잠시 후 다시 시도해 주세요"
              action={
                <Button type="button" variant="tonal" size="md" onClick={() => void loadData()}>
                  다시 시도
                </Button>
              }
            />
          )}

          {!dataLoading && !failedTabs.has(activeTab) && activeTab === "likes" && (
            <div className="space-y-2">
              <Tabs
                variant="segment"
                ariaLabel="즐겨찾기 종류"
                items={[
                  { key: "places", label: "장소", count: likedPlaces.length },
                  { key: "courses", label: "코스", count: likedCourses.length }
                ]}
                value={likesSubTab}
                onValueChange={(key) => setLikesSubTab(key as "places" | "courses")}
              />

              {likesSubTab === "places" &&
                (likedPlaces.length === 0 ? (
                  <EmptyState
                    compact
                    visual="pin"
                    title="즐겨찾기한 장소가 없어요"
                    description="마음에 드는 장소에 하트를 눌러 보세요"
                    action={<EmptyAction href="/map" label="지도에서 찾기" />}
                  />
                ) : (
                  <ul className="divide-hairline-soft divide-y">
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
                    compact
                    visual="compass"
                    title="즐겨찾기한 코스가 없어요"
                    description="다른 사람이 만든 코스를 둘러보세요"
                    action={<EmptyAction href="/course" label="코스 둘러보기" />}
                  />
                ) : (
                  <ul className="divide-hairline-soft divide-y">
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
            !failedTabs.has(activeTab) &&
            activeTab === "courses" &&
            (myCourses.length === 0 ? (
              <EmptyState
                compact
                visual="compass"
                title="만든 코스가 없어요"
                description="가고 싶은 장소를 모아 코스로 만들어 보세요"
                action={<EmptyAction href="/course" label="코스 만들기" />}
              />
            ) : (
              <ul className="divide-hairline-soft divide-y">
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
            !failedTabs.has(activeTab) &&
            activeTab === "posts" &&
            (myPosts.length === 0 ? (
              <EmptyState
                compact
                visual="memo"
                title="작성한 글이 없어요"
                description="다녀온 곳의 후기를 남겨 보세요"
                action={<EmptyAction href="/community" label="커뮤니티 가기" />}
              />
            ) : (
              <ul className="divide-hairline-soft divide-y">
                {myPosts.map((post) => (
                  <li key={post.id}>
                    <Link
                      href={`/community/${post.id}`}
                      className="pressable-row focus-visible:ring-ring -mx-5 flex min-h-[4.5rem] flex-col justify-center gap-1 px-5 py-3.5 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                    >
                      <span className="text-caption text-accent font-semibold">
                        {post.post_type}
                      </span>
                      <h3 className="text-subheading text-ink line-clamp-2">{post.title}</h3>
                      <div className="text-label text-stone tabular flex items-center gap-3">
                        <span>{new Date(post.created_at).toLocaleDateString("ko-KR")}</span>
                        <span className="flex items-center gap-1">
                          <Heart className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">좋아요</span>
                          {post.like_count}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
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
            !failedTabs.has(activeTab) &&
            activeTab === "reports" &&
            (reports.length === 0 ? (
              <EmptyState
                compact
                visual="megaphone"
                title="제보 이력이 없어요"
                description="지도에서 장소 정보가 다르면 제보해 주세요"
              />
            ) : (
              <ul className="divide-hairline-soft divide-y">
                {reports.map((report) => {
                  const approved = report.status === "approved";
                  const rejected = report.status === "rejected";
                  const StatusIcon = approved ? CheckCircle2 : rejected ? CircleX : Clock;
                  return (
                    <li key={report.id} className="flex items-start justify-between gap-3 py-3.5">
                      <div className="min-w-0">
                        <div className="mb-1 flex min-w-0 items-center gap-2">
                          <span className="text-subheading text-ink truncate">
                            {report.target_name}
                          </span>
                          <Badge
                            tone={approved ? "brand" : rejected ? "error" : "warn"}
                            shape="status"
                            className="shrink-0"
                          >
                            <StatusIcon aria-hidden="true" />
                            {REPORT_STATUS_LABELS[report.status]}
                          </Badge>
                        </div>
                        <p className="text-body text-steel truncate">{report.content}</p>
                        <p className="text-caption text-stone tabular mt-1">
                          {new Date(report.created_at).toLocaleDateString("ko-KR")}
                        </p>
                      </div>
                      {report.points_awarded > 0 && (
                        <div className="text-subheading text-accent tabular shrink-0">
                          +{report.points_awarded}P
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ))}
        </div>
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
  icon,
  label,
  value
}: {
  href: string;
  icon: SymbolIconName;
  label: string;
  value?: string;
}) {
  return (
    <Link
      href={href}
      className="pressable-row focus-visible:ring-ring flex min-h-14 items-center gap-3.5 px-5 py-2.5 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
    >
      <span className="bg-surface flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
        <SymbolIcon name={icon} size={28} />
      </span>
      <span className="text-subheading text-ink min-w-0 flex-1 break-keep">{label}</span>
      {value && (
        <span className="text-label text-stone max-w-[42%] shrink-0 truncate">{value}</span>
      )}
      <ChevronRight className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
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
      className="pressable-row focus-visible:ring-ring -mx-5 flex min-h-[4.5rem] items-center gap-3.5 px-5 py-3 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
    >
      <div className="bg-surface text-stone flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-full w-full object-cover" />
        ) : (
          <Icon className="h-6 w-6" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-subheading text-ink line-clamp-2">{title}</h3>
        <p className="text-label text-stone mt-0.5 truncate">{meta}</p>
      </div>
      <ChevronRight className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
    </Link>
  );
}

function EmptyAction({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild variant="tonal" size="md">
      <Link href={href}>{label}</Link>
    </Button>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-1" role="status" aria-label="불러오는 중">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 py-3" aria-hidden="true">
          <div className="skeleton h-14 w-14 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-2/3" />
            <div className="skeleton h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function MyPageSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-3" role="status" aria-label="불러오는 중">
      <div className="flex items-center gap-4 py-3" aria-hidden="true">
        <div className="skeleton h-16 w-16 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-7 w-32" />
          <div className="skeleton h-4 w-20" />
        </div>
      </div>
      <div className="surface-group space-y-3 p-5" aria-hidden="true">
        <div className="skeleton h-4 w-24" />
        <div className="skeleton h-9 w-36" />
        <div className="skeleton h-2 w-full rounded-full" />
      </div>
      <div className="surface-group space-y-3 p-5" aria-hidden="true">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex items-center gap-3.5">
            <div className="skeleton h-10 w-10 rounded-xl" />
            <div className="skeleton h-4 flex-1" />
          </div>
        ))}
      </div>
    </div>
  );
}
