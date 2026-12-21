import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminMember } from "@/lib/community/ownership";
import {
  errorMessageOf,
  replaceAttachments,
  type AttachmentReplacement
} from "@/lib/community/attachments";

export const dynamic = "force-dynamic";

const DETAIL_COLUMNS =
  "post_id, board_id, title, content, writer_id, writer_nm, rating, course_rating, view_cnt, like_cnt, comment_cnt, notice_yn, created_at, content_id, course_id, tb_board(board_nm, comment_yn, reply_yn), tb_members!writer_id(community_level), tb_post_image(image_url, sort_order), tb_post_file(file_url, file_name, file_size, sort_order)";

type BoardRef =
  | { board_nm: string; comment_yn: boolean; reply_yn: boolean }
  | { board_nm: string; comment_yn: boolean; reply_yn: boolean }[]
  | null;
type MemberLevelRef = { community_level?: number } | { community_level?: number }[] | null;

function boardInfoOf(ref: BoardRef): { board_nm: string; comment_yn: boolean; reply_yn: boolean } {
  const b = Array.isArray(ref) ? ref[0] : ref;
  return {
    board_nm: b?.board_nm ?? "알 수 없음",
    comment_yn: b?.comment_yn ?? false,
    reply_yn: b?.reply_yn ?? false
  };
}

function communityLevelOf(ref: MemberLevelRef): number {
  const row = Array.isArray(ref) ? ref[0] : ref;
  return row?.community_level ?? 1;
}

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const postId = Number(id);
  if (!Number.isFinite(postId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("tb_post")
      .select(DETAIL_COLUMNS)
      .eq("post_id", postId)
      .eq("use_yn", true)
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const { tb_board, tb_members, tb_post_image, tb_post_file, writer_id, ...rest } =
      data as typeof data & {
        tb_board: BoardRef;
        tb_members: MemberLevelRef;
        tb_post_image: { image_url: string; sort_order: number }[];
        tb_post_file: {
          file_url: string;
          file_name: string;
          file_size: number | null;
          sort_order: number;
        }[];
      };

    const images = [...(tb_post_image ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => i.image_url);
    const files = [...(tb_post_file ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((f) => ({ url: f.file_url, name: f.file_name, size: f.file_size }));

    // 조회수 증가는 POST .../view 에서만 (GET 중복·수정 로드·Strict Mode 이중 호출 방지)

    let attachedPlace: { content_id: string; name: string; image: string } | null = null;
    if (rest.content_id != null) {
      const { data: place } = await supabase
        .from("tb_place")
        .select("contentid, title, firstimage")
        .eq("contentid", rest.content_id)
        .maybeSingle();
      if (place) {
        attachedPlace = {
          content_id: String(place.contentid),
          name: place.title,
          image: place.firstimage ?? ""
        };
      }
    }

    // tb_course는 RLS로 보호돼 있어(작성자 본인만 select) 다른 사용자가 첨부된 코스 이름을
    // 보려면 admin 클라이언트가 필요하다 (공유코스 목록과 동일한 이유).
    let attachedCourse: { course_id: number; course_nm: string } | null = null;
    if (rest.course_id != null) {
      const admin = createAdminClient();
      const { data: course } = await admin
        .from("tb_course")
        .select("course_id, course_nm")
        .eq("course_id", rest.course_id)
        .maybeSingle();
      if (course) {
        attachedCourse = { course_id: course.course_id, course_nm: course.course_nm };
      }
    }

    const {
      data: { user }
    } = await supabase.auth.getUser();
    let canEdit = false;
    let canDelete = false;
    let liked = false;
    let isAdmin = false;
    if (user) {
      const owner = user.id === writer_id;
      isAdmin = await isAdminMember(supabase, user.id);
      // 수정은 작성자 본인, 또는 writer_id가 없는(초기 데이터 등) 관리자 표시 글은 관리자도 가능.
      // 삭제는 작성자 본인 또는 관리자(다른 사람 글도 삭제는 가능).
      canEdit = owner || (isAdmin && writer_id == null);
      canDelete = owner || isAdmin;
      const { data: likeRow } = await supabase
        .from("tb_post_likes")
        .select("user_id")
        .eq("post_id", postId)
        .eq("user_id", user.id)
        .maybeSingle();
      liked = !!likeRow;
    }

    const boardInfo = boardInfoOf(tb_board);

    let reply: {
      reply_id: number;
      content: string;
      writer_nm: string;
      created_at: string;
      updated_at: string;
    } | null = null;
    if (boardInfo.reply_yn) {
      const { data: replyRow } = await supabase
        .from("tb_post_reply")
        .select("reply_id, content, writer_nm, created_at, updated_at")
        .eq("post_id", postId)
        .eq("use_yn", true)
        .maybeSingle();
      reply = replyRow ?? null;
    }

    return NextResponse.json({
      post: {
        id: rest.post_id,
        ...rest,
        board_nm: boardInfo.board_nm,
        comment_yn: boardInfo.comment_yn,
        reply_yn: boardInfo.reply_yn,
        writer_community_level: communityLevelOf(tb_members),
        attached_place: attachedPlace,
        attached_course: attachedCourse,
        images,
        files,
        can_edit: canEdit,
        can_delete: canDelete,
        liked,
        reply,
        can_manage_reply: boardInfo.reply_yn && isAdmin
      }
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch post" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const postId = Number(id);
  if (!Number.isFinite(postId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  // QA 테스트 전용: 첨부 저장 실패(새 첨부 저장 실패 → 기존 첨부 유지) 시나리오를 재현하기 위한
  // 훅. 운영 환경에서는 절대 동작하지 않는다. 사용법:
  // fetch(`/api/community/board-posts/${id}?debugFailAttachment=images`, { method: "PATCH", ... })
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

    const { data: existing, error: fetchError } = await supabase
      .from("tb_post")
      .select("post_id, board_id, writer_id")
      .eq("post_id", postId)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing)
      return NextResponse.json({ error: "게시글을 찾을 수 없습니다." }, { status: 404 });

    const isOwner = existing.writer_id === user.id;
    const canEditOwnerless = existing.writer_id == null && (await isAdminMember(supabase, user.id));
    if (!isOwner && !canEditOwnerless) {
      return NextResponse.json({ error: "본인 글만 수정할 수 있습니다." }, { status: 403 });
    }
    // 작성자가 없는 글을 관리자가 고칠 때는 RLS(작성자 본인만 수정)에 막혀 0건 수정으로 조용히
    // 끝날 수 있다. 권한은 위에서 서버가 확인했으니 이 경우만 서비스 롤 클라이언트로 쓴다.
    const writer = isOwner ? supabase : createAdminClient();

    let body: {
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

    const updates: Record<string, unknown> = {};

    if (body.title !== undefined) {
      const trimmed = body.title.trim();
      if (!trimmed) return NextResponse.json({ error: "제목을 입력해 주세요." }, { status: 400 });
      updates.title = trimmed;
    }
    if (body.content !== undefined) {
      const trimmed = body.content.trim();
      if (!trimmed) return NextResponse.json({ error: "내용을 입력해 주세요." }, { status: 400 });
      updates.content = trimmed;
    }
    if (body.content_id !== undefined) {
      updates.content_id =
        typeof body.content_id === "string" && body.content_id.trim()
          ? body.content_id.trim()
          : null;
    }
    if (body.course_id !== undefined) {
      updates.course_id =
        body.course_id != null && Number.isFinite(Number(body.course_id))
          ? Number(body.course_id)
          : null;
    }
    if (body.rating !== undefined) {
      if (body.rating == null) {
        updates.rating = null;
      } else {
        const { data: board } = await supabase
          .from("tb_board")
          .select("rating_yn")
          .eq("board_id", existing.board_id)
          .maybeSingle();
        const parsed = Number(body.rating);
        if (!board?.rating_yn || !Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
          return NextResponse.json({ error: "별점은 1~5 사이로 입력해 주세요." }, { status: 400 });
        }
        updates.rating = parsed;
      }
    }
    if (body.course_rating !== undefined) {
      if (body.course_rating == null) {
        updates.course_rating = null;
      } else {
        const { data: board } = await supabase
          .from("tb_board")
          .select("rating_yn")
          .eq("board_id", existing.board_id)
          .maybeSingle();
        const parsed = Number(body.course_rating);
        if (!board?.rating_yn || !Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
          return NextResponse.json(
            { error: "코스 별점은 1~5 사이로 입력해 주세요." },
            { status: 400 }
          );
        }
        updates.course_rating = parsed;
      }
    }

    let images: string[] | undefined;
    let files: { url: string; name: string; size?: number }[] | undefined;
    if (body.images !== undefined || body.files !== undefined) {
      // 게시판 설정 조회가 실패했는데 그대로 진행하면 allow_* 가 false로 취급돼 첨부가
      // 전부 지워진다. 조회 실패/게시판 없음은 첨부를 건드리지 않고 에러로 끝낸다.
      const { data: board, error: boardError } = await supabase
        .from("tb_board")
        .select("allow_image, allow_file, max_upload_count")
        .eq("board_id", existing.board_id)
        .maybeSingle();
      if (boardError) throw boardError;
      if (!board) {
        return NextResponse.json({ error: "게시판 정보를 찾을 수 없습니다." }, { status: 400 });
      }
      images = board.allow_image ? (body.images ?? []).filter(Boolean) : [];
      files = board.allow_file ? (body.files ?? []).filter((f) => f?.url) : [];
      if (images.length + files.length > (board.max_upload_count ?? 0)) {
        return NextResponse.json(
          { error: `첨부는 최대 ${board.max_upload_count ?? 0}개까지 가능합니다.` },
          { status: 400 }
        );
      }
    }

    if (Object.keys(updates).length === 0 && images === undefined && files === undefined) {
      return NextResponse.json({ error: "변경할 내용이 없습니다." }, { status: 400 });
    }

    // 본문 수정을 먼저 해, 권한 문제(0건 수정)면 첨부를 건드리기 전에 멈춘다.
    if (Object.keys(updates).length > 0) {
      updates.updated_at = new Date().toISOString();
      const { data: updatedRows, error: updateError } = await writer
        .from("tb_post")
        .update(updates)
        .eq("post_id", postId)
        .select("post_id");
      if (updateError) throw updateError;
      if (!updatedRows || updatedRows.length === 0) {
        return NextResponse.json(
          { error: "게시글을 수정하지 못했습니다. 권한을 확인해 주세요." },
          { status: 403 }
        );
      }
    }

    // 첨부는 "새 행 저장 → 성공하면 예전 행 삭제" 순서로 교체한다(replaceAttachments).
    // 트랜잭션이 없어도 저장이 실패하면 원래 첨부가 그대로 남고, 실패를 성공으로 알리지 않는다.
    if (images !== undefined || files !== undefined) {
      const nextImages = images;
      const nextFiles = files;
      const replacements: AttachmentReplacement[] = [];
      if (nextImages !== undefined) {
        replacements.push({
          label: "이미지",
          hasRows: nextImages.length > 0,
          listIds: async () => {
            const { data, error } = await writer
              .from("tb_post_image")
              .select("image_id")
              .eq("post_id", postId);
            return { data: (data ?? []).map((r) => r.image_id as number), error };
          },
          insert: async () => {
            if (debugFailAttachment === "images") {
              return { data: [], error: new Error("[QA 테스트] 이미지 저장 강제 실패") };
            }
            const { data, error } = await writer
              .from("tb_post_image")
              .insert(
                nextImages.map((image_url, i) => ({ post_id: postId, image_url, sort_order: i }))
              )
              .select("image_id");
            return { data: (data ?? []).map((r) => r.image_id as number), error };
          },
          deleteIds: async (ids) => {
            const { error } = await writer
              .from("tb_post_image")
              .delete()
              .eq("post_id", postId)
              .in("image_id", ids);
            return { error };
          }
        });
      }
      if (nextFiles !== undefined) {
        replacements.push({
          label: "첨부 이미지",
          hasRows: nextFiles.length > 0,
          listIds: async () => {
            const { data, error } = await writer
              .from("tb_post_file")
              .select("file_id")
              .eq("post_id", postId);
            return { data: (data ?? []).map((r) => r.file_id as number), error };
          },
          insert: async () => {
            if (debugFailAttachment === "files") {
              return { data: [], error: new Error("[QA 테스트] 파일 저장 강제 실패") };
            }
            const { data, error } = await writer
              .from("tb_post_file")
              .insert(
                nextFiles.map((f, i) => ({
                  post_id: postId,
                  file_url: f.url,
                  file_name: f.name,
                  file_size: f.size ?? null,
                  sort_order: i
                }))
              )
              .select("file_id");
            return { data: (data ?? []).map((r) => r.file_id as number), error };
          },
          deleteIds: async (ids) => {
            const { error } = await writer
              .from("tb_post_file")
              .delete()
              .eq("post_id", postId)
              .in("file_id", ids);
            return { error };
          }
        });
      }

      const result = await replaceAttachments(replacements);
      if (!result.ok) {
        return NextResponse.json(
          {
            error: `${result.label} 저장에 실패해 기존 첨부를 유지했습니다. 잠시 후 다시 시도해 주세요. (${errorMessageOf(result.error, "알 수 없는 오류")})`
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: errorMessageOf(e, "게시글 수정에 실패했습니다.") },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const postId = Number(id);
  if (!Number.isFinite(postId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const {
      data: { user }
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    }

    const { data: existing, error: fetchError } = await supabase
      .from("tb_post")
      .select("post_id, writer_id")
      .eq("post_id", postId)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing)
      return NextResponse.json({ error: "게시글을 찾을 수 없습니다." }, { status: 404 });

    const owner = existing.writer_id === user.id;
    if (!owner && !(await isAdminMember(supabase, user.id))) {
      return NextResponse.json({ error: "본인 글만 삭제할 수 있습니다." }, { status: 403 });
    }

    // 관리자가 남의 글을 지울 때 RLS에 막혀 0건 삭제로 "성공"이 되지 않도록 서비스 롤로 지우고,
    // 실제로 지워졌는지 확인한다.
    const deleter = owner ? supabase : createAdminClient();
    const { data: deletedRows, error: deleteError } = await deleter
      .from("tb_post")
      .delete()
      .eq("post_id", postId)
      .select("post_id");
    if (deleteError) throw deleteError;
    if (!deletedRows || deletedRows.length === 0) {
      return NextResponse.json(
        { error: "게시글을 삭제하지 못했습니다. 권한을 확인해 주세요." },
        { status: 403 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: errorMessageOf(e, "게시글 삭제에 실패했습니다.") },
      { status: 500 }
    );
  }
}
