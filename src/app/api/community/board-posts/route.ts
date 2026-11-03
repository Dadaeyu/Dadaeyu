import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { applyIlikeSearch, parseListParams } from "@/lib/admin/list-query";
import { awardPoints, POINT_REASON } from "@/lib/community/points";
import { errorMessageOf } from "@/lib/community/attachments";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  linkedNamesOf,
  uniqueLinkedIds,
  type LinkedPlace,
  type LinkedRefRow
} from "@/lib/community/linked-names";

export const dynamic = "force-dynamic";

// 작성자 uuid(writer_id)는 목록 응답에 노출하지 않는다 — 등급 조인은 FK 이름(tb_members!writer_id)만으로 된다.
const LIST_COLUMNS =
  "post_id, board_id, title, content, writer_nm, view_cnt, like_cnt, comment_cnt, notice_yn, created_at, content_id, course_id, tb_board(board_nm), tb_members!writer_id(community_level), tb_post_image(image_url, sort_order)";

type PostImageRef = { image_url: string | null; sort_order: number | null }[] | null;

/** 목록 한 줄 미리보기 — 에디터 HTML 태그·엔티티를 걷어내고 앞부분만 보낸다(본문 전체는 내보내지 않음). */
function previewOf(content: unknown): string {
  if (typeof content !== "string") return "";
  const text = content
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 80 ? `${text.slice(0, 80)}…` : text;
}

function thumbnailOf(images: PostImageRef): string | null {
  if (!Array.isArray(images) || images.length === 0) return null;
  const sorted = [...images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return sorted.find((img) => img.image_url)?.image_url ?? null;
}

type BoardRef = { board_nm: string } | { board_nm: string }[] | null;
type MemberLevelRef = { community_level?: number } | { community_level?: number }[] | null;

function boardNameOf(ref: BoardRef): string {
  if (Array.isArray(ref)) return ref[0]?.board_nm ?? "알 수 없음";
  return ref?.board_nm ?? "알 수 없음";
}

function communityLevelOf(ref: MemberLevelRef): number {
  const row = Array.isArray(ref) ? ref[0] : ref;
  return row?.community_level ?? 1;
}

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

/**
 * 목록 행의 "연결된 장소·코스" 칩용 이름(+ 장소 대표 사진) — 장소 1회·코스 1회 묶음 조회(N+1 없음).
 * tb_course 는 RLS(작성자만 select)라 admin 으로 읽되, 공개(open_yn=Y)·삭제 안 됨 코스 이름만 노출한다.
 * 조회 실패는 칩만 빠지면 되므로 목록 전체를 실패시키지 않는다.
 */
async function loadLinkedNames(
  supabase: ServerSupabase,
  rows: LinkedRefRow[]
): Promise<{ places: Map<string, LinkedPlace>; courseNames: Map<number, string> }> {
  const { contentIds, courseIds } = uniqueLinkedIds(rows);
  const places = new Map<string, LinkedPlace>();
  const courseNames = new Map<number, string>();
  await Promise.all([
    contentIds.length > 0
      ? Promise.resolve(
          supabase
            .from("tb_place")
            .select("contentid, title, firstimage")
            .in("contentid", contentIds)
        )
          .then(({ data }) => {
            for (const p of data ?? []) {
              if (p.title) {
                places.set(String(p.contentid), {
                  name: String(p.title),
                  image: p.firstimage ? String(p.firstimage) : null
                });
              }
            }
          })
          .catch(() => {})
      : null,
    courseIds.length > 0
      ? Promise.resolve()
          .then(() =>
            createAdminClient()
              .from("tb_course")
              .select("course_id, course_nm")
              .in("course_id", courseIds)
              .eq("open_yn", "Y")
              .or("delete_yn.is.null,delete_yn.eq.N")
          )
          .then(({ data }) => {
            for (const c of data ?? []) {
              if (c.course_nm) courseNames.set(Number(c.course_id), String(c.course_nm));
            }
          })
          .catch(() => {})
      : null
  ]);
  return { places, courseNames };
}

async function insertPostAttachments(
  supabase: ServerSupabase,
  postId: number,
  images: string[],
  files: { url: string; name: string; size?: number }[],
  debugFailAttachment: string | null
): Promise<unknown> {
  if (images.length > 0) {
    if (debugFailAttachment === "images") return new Error("[QA 테스트] 이미지 저장 강제 실패");
    const { error } = await supabase
      .from("tb_post_image")
      .insert(images.map((image_url, i) => ({ post_id: postId, image_url, sort_order: i })));
    if (error) return error;
  }
  if (files.length > 0) {
    if (debugFailAttachment === "files") return new Error("[QA 테스트] 파일 저장 강제 실패");
    const { error } = await supabase.from("tb_post_file").insert(
      files.map((f, i) => ({
        post_id: postId,
        file_url: f.url,
        file_name: f.name,
        file_size: f.size ?? null,
        sort_order: i
      }))
    );
    if (error) return error;
  }
  return null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const { page, pageSize, q, from, to } = parseListParams(searchParams);
  const boardIdParam = searchParams.get("boardId");
  const contentIdParam = searchParams.get("contentId");

  try {
    const supabase = await createClient();

    let query = supabase
      .from("tb_post")
      .select(LIST_COLUMNS, { count: "exact" })
      .eq("use_yn", true)
      .order("notice_yn", { ascending: false })
      .order("created_at", { ascending: false })
      .order("post_id", { ascending: false });

    if (boardIdParam) {
      const boardId = Number(boardIdParam);
      if (Number.isFinite(boardId)) query = query.eq("board_id", boardId);
    }

    if (contentIdParam) {
      query = query.eq("content_id", contentIdParam);
    }

    query = applyIlikeSearch(query, "title", q);

    const { data, error, count } = await query.range(from, to);
    if (error) throw error;

    const { places, courseNames } = await loadLinkedNames(supabase, (data ?? []) as LinkedRefRow[]);

    const items = (data ?? []).map((row) => {
      const { tb_board, tb_members, tb_post_image, content, content_id, course_id, ...rest } =
        row as typeof row & {
          tb_board: BoardRef;
          tb_members: MemberLevelRef;
          tb_post_image: PostImageRef;
          content: unknown;
          content_id: string | null;
          course_id: number | null;
        };
      return {
        id: rest.post_id,
        ...rest,
        ...linkedNamesOf({ content_id, course_id }, places, courseNames),
        board_nm: boardNameOf(tb_board),
        writer_community_level: communityLevelOf(tb_members),
        preview: previewOf(content),
        thumbnail_url: thumbnailOf(tb_post_image)
      };
    });

    return NextResponse.json({ items, total: count ?? 0, page, pageSize });
  } catch (e) {
    return NextResponse.json(
      { error: errorMessageOf(e, "게시글을 불러오지 못했습니다.") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  // QA 테스트 전용: 첨부 insert 실패 시나리오 재현용 훅. 운영 환경에서는 동작하지 않는다.
  // 사용법: fetch(`/api/community/board-posts?debugFailAttachment=images`, { method: "POST", ... })
  const debugFailAttachment =
    process.env.NODE_ENV !== "production"
      ? new URL(request.url).searchParams.get("debugFailAttachment")
      : null;

  try {
    const supabase = await createClient();
    const {
      data: { user }
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    }

    let body: {
      board_id?: number;
      title?: string;
      content?: string;
      content_id?: string | null;
      course_id?: number | null;
      rating?: number | null;
      course_rating?: number | null;
      images?: string[];
      files?: { url: string; name: string; size?: number }[];
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const board_id = Number(body.board_id);
    const title = (body.title ?? "").trim();
    const content = (body.content ?? "").trim();
    const content_id =
      typeof body.content_id === "string" && body.content_id.trim() ? body.content_id.trim() : null;
    const course_id =
      body.course_id != null && Number.isFinite(Number(body.course_id))
        ? Number(body.course_id)
        : null;

    if (!Number.isFinite(board_id) || board_id <= 0) {
      return NextResponse.json({ error: "게시판을 선택해 주세요." }, { status: 400 });
    }
    if (!title) return NextResponse.json({ error: "제목을 입력해 주세요." }, { status: 400 });
    if (!content) return NextResponse.json({ error: "내용을 입력해 주세요." }, { status: 400 });

    const { data: board, error: boardError } = await supabase
      .from("tb_board")
      .select("board_id, use_yn, rating_yn, allow_image, allow_file, max_upload_count")
      .eq("board_id", board_id)
      .maybeSingle();

    if (boardError) throw boardError;
    if (!board || !board.use_yn) {
      return NextResponse.json(
        { error: "존재하지 않거나 사용할 수 없는 게시판입니다." },
        { status: 400 }
      );
    }

    let rating: number | null = null;
    if (board.rating_yn && body.rating != null) {
      const parsed = Number(body.rating);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
        return NextResponse.json({ error: "별점은 1~5 사이로 입력해 주세요." }, { status: 400 });
      }
      rating = parsed;
    }

    let course_rating: number | null = null;
    if (board.rating_yn && body.course_rating != null) {
      const parsed = Number(body.course_rating);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
        return NextResponse.json(
          { error: "코스 별점은 1~5 사이로 입력해 주세요." },
          { status: 400 }
        );
      }
      course_rating = parsed;
    }

    const images = board.allow_image ? (body.images ?? []).filter(Boolean) : [];
    const files = board.allow_file ? (body.files ?? []).filter((f) => f?.url) : [];
    if (images.length + files.length > board.max_upload_count) {
      return NextResponse.json(
        { error: `첨부는 최대 ${board.max_upload_count}개까지 가능합니다.` },
        { status: 400 }
      );
    }

    const { data: member, error: memberError } = await supabase
      .from("tb_members")
      .select("id, nickname")
      .eq("id", user.id)
      .maybeSingle();

    if (memberError) throw memberError;
    if (!member) {
      return NextResponse.json({ error: "회원 정보를 찾을 수 없습니다." }, { status: 403 });
    }

    const { data, error } = await supabase
      .from("tb_post")
      .insert({
        board_id,
        title,
        content,
        content_id,
        course_id,
        rating,
        course_rating,
        writer_id: user.id,
        writer_nm: member.nickname
      })
      .select("post_id")
      .single();

    if (error) throw error;

    // 첨부 저장이 실패하면 글만 남고 첨부가 빠진 채 "등록 완료"가 되면 안 된다. 방금 만든 글을
    // 지워(첨부 행은 FK cascade로 함께 삭제) 등록 전 상태로 되돌리고 실패를 알린다.
    const attachmentError = await insertPostAttachments(
      supabase,
      data.post_id,
      images,
      files,
      debugFailAttachment
    );
    if (attachmentError) {
      const { error: rollbackError } = await supabase
        .from("tb_post")
        .delete()
        .eq("post_id", data.post_id);
      return NextResponse.json(
        {
          error: rollbackError
            ? `첨부 저장에 실패했습니다. 첨부 없이 글이 등록됐을 수 있으니 내 글을 확인해 주세요. (${errorMessageOf(attachmentError, "알 수 없는 오류")})`
            : `첨부 저장에 실패해 글을 등록하지 않았습니다. 다시 시도해 주세요. (${errorMessageOf(attachmentError, "알 수 없는 오류")})`
        },
        { status: 500 }
      );
    }

    try {
      await awardPoints({
        userId: user.id,
        reason: POINT_REASON.POST_CREATE,
        refType: "board_post",
        refId: data.post_id
      });
    } catch {
      // 글 등록은 유지
    }

    return NextResponse.json({ post: { id: data.post_id } }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { error: errorMessageOf(e, "게시글 등록에 실패했습니다.") },
      { status: 500 }
    );
  }
}
