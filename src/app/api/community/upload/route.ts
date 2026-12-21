import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { errorMessageOf, validateCommunityAttachment } from "@/lib/community/attachments";

export const dynamic = "force-dynamic";

const BUCKET = "postImg";

// 확장자는 사용자가 붙인 파일명이 아니라 검증된 MIME 타입에서 정한다.
const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp"
};

// 게시글 작성/수정 화면의 이미지 첨부 업로드(사진 첨부·이미지 첨부 모두 이미지 전용). tb_board.allow_image/allow_file 여부는
// 호출하는 쪽(글쓰기 화면)에서 board 설정을 보고 판단하고, 여긴 실제 스토리지 업로드만 담당한다.
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user }
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "파일이 없습니다." }, { status: 400 });
    }
    // 화면에서도 같은 규칙으로 거르지만, API를 직접 호출하는 경우를 위해 서버에서 다시 검사한다.
    // (SVG처럼 스크립트를 품을 수 있는 형식은 공개 버킷에 올리지 않는다.)
    const invalid = validateCommunityAttachment(file);
    if (invalid) {
      return NextResponse.json({ error: invalid }, { status: 400 });
    }

    const ext = EXTENSION_BY_TYPE[file.type.toLowerCase()] ?? "";
    const path = `${user.id}/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type });
    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);

    return NextResponse.json({ url: data.publicUrl, name: file.name, size: file.size });
  } catch (e) {
    return NextResponse.json(
      { error: errorMessageOf(e, "업로드에 실패했습니다.") },
      { status: 500 }
    );
  }
}
