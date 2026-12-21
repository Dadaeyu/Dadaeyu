import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { T } from "@/lib/supabase/tables";
import {
  buildStoredReportContent,
  placeMarker,
  REPORT_COOLDOWN_MS,
  REPORT_RETENTION_MS,
  toPublicPlaceReports,
  validatePlaceReportInput
} from "@/lib/place/placeStatusReports";

export const dynamic = "force-dynamic";

// 장소 "정보 제보"(POST) 와 "실시간 상황"(GET).
// 저장소는 tb_place_reports — supabase/schema-place-status-reports.sql 이 content_id·report_type 을 더한다.
// 그 마이그레이션 전이면 두 컬럼 없이 저장하고 content 의 "(장소 ID n)" 표식으로 조회한다.

type ReportRow = {
  id: number;
  report_type?: string | null;
  content: string;
  status: string;
  created_at: string;
};

// PostgREST: 없는 컬럼 → 42703(undefined_column) 또는 PGRST204(schema cache 에 컬럼 없음)
// 마이그레이션 전이라 테이블 자체가 없으면(PGRST205/42P01) 오류 대신 "제보 기능 준비 중"으로 응답한다.
function isMissingTableError(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === "PGRST205" || error.code === "42P01";
}

function isMissingColumnError(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /column .* does not exist|could not find the .* column/iu.test(error.message ?? "")
  );
}

export async function GET(request: Request) {
  const contentId = (new URL(request.url).searchParams.get("contentId") ?? "").trim();
  if (!/^\d{1,20}$/u.test(contentId)) {
    return NextResponse.json({ error: "contentId required" }, { status: 400 });
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { reports: [], available: false, checkedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const now = Date.now();
  const since = new Date(now - REPORT_RETENTION_MS).toISOString();

  let rows: ReportRow[] = [];
  const primary = await admin
    .from(T.placeReports)
    .select("id, report_type, content, status, created_at")
    .eq("content_id", contentId)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(30);

  if (isMissingTableError(primary.error)) {
    return NextResponse.json(
      { reports: [], available: false, checkedAt: new Date(now).toISOString() },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }
  if (primary.error && isMissingColumnError(primary.error)) {
    const fallback = await admin
      .from(T.placeReports)
      .select("id, content, status, created_at")
      .ilike("content", `%${placeMarker(contentId)}`)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(30);
    if (fallback.error) {
      return NextResponse.json({ error: "제보를 불러오지 못했습니다." }, { status: 500 });
    }
    rows = (fallback.data ?? []) as ReportRow[];
  } else if (primary.error) {
    return NextResponse.json({ error: "제보를 불러오지 못했습니다." }, { status: 500 });
  } else {
    rows = (primary.data ?? []) as ReportRow[];
  }

  return NextResponse.json(
    {
      reports: toPublicPlaceReports(rows, now),
      available: true,
      checkedAt: new Date(now).toISOString()
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "로그인 후 제보할 수 있어요." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const parsed = validatePlaceReportInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const input = parsed.value;

  // 같은 장소에 같은 사람이 짧은 시간에 여러 번 올리는 것을 막는다(본인 행만 RLS 로 조회 가능).
  const cooldownSince = new Date(Date.now() - REPORT_COOLDOWN_MS).toISOString();
  const { data: recent } = await supabase
    .from(T.placeReports)
    .select("id")
    .eq("user_id", user.id)
    .ilike("content", `%${placeMarker(input.contentId)}`)
    .gte("created_at", cooldownSince)
    .limit(1);
  if (recent && recent.length > 0) {
    return NextResponse.json(
      { error: "이 장소에는 방금 제보하셨어요. 10분 뒤에 다시 제보할 수 있어요." },
      { status: 429 }
    );
  }

  const baseRow = {
    user_id: user.id,
    place_id: null,
    target_name: input.placeName,
    content: buildStoredReportContent(input)
  };

  let result = await supabase
    .from(T.placeReports)
    .insert({ ...baseRow, content_id: input.contentId, report_type: input.type })
    .select("id, created_at")
    .single();

  if (result.error && isMissingColumnError(result.error)) {
    result = await supabase.from(T.placeReports).insert(baseRow).select("id, created_at").single();
  }

  if (result.error) {
    return NextResponse.json(
      { error: "제보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 }
    );
  }

  return NextResponse.json({ id: result.data.id, createdAt: result.data.created_at });
}
