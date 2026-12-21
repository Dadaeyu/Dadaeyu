import { NextResponse } from "next/server";
import { normalizeEmail } from "@/lib/auth/email";
import { buildTokenHashConfirmUrl } from "@/lib/auth/email-confirm-link";

function jsonError(message: string, code: string, status: number) {
  return NextResponse.json({ error: message, code }, { status });
}

/**
 * 미인증 사용자용 token_hash 인증 링크 발급 (로컬 개발 전용)
 * 링크를 응답으로 돌려주면 이메일만 아는 사람이 그 계정으로 로그인할 수 있으므로
 * 운영 환경에서는 막고, 인증은 메일로만 받는다.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return jsonError("개발 환경에서만 사용할 수 있습니다.", "forbidden", 403);
  }

  let body: { email?: string; next?: string };

  try {
    body = await request.json();
  } catch {
    return jsonError("요청 형식이 올바르지 않습니다.", "invalid_request", 400);
  }

  const email = normalizeEmail(body.email ?? "");
  if (!email) {
    return jsonError("이메일을 입력해 주세요.", "email_required", 400);
  }

  const origin = new URL(request.url).origin;
  const confirmLink = await buildTokenHashConfirmUrl(email, origin, { next: body.next });

  if (!confirmLink) {
    return jsonError("인증 링크를 만들지 못했습니다.", "link_failed", 400);
  }

  return NextResponse.json({
    ok: true,
    confirmLink,
    message: "아래 링크로 인증할 수 있습니다. Gmail·네이버 앱에서 열어도 됩니다."
  });
}
