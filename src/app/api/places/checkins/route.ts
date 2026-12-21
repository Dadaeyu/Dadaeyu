import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  isValidFieldCheckinTag,
  normalizeCheckinNote,
  type FieldCheckinTag,
  type PlaceFieldCheckinItem
} from "@/lib/checkins/placeCheckin";
import { createFixedWindowRateLimiter } from "@/lib/server/fixed-window-rate-limit";
import { resolveChatClientKey } from "@/lib/chat/server/request-identity";
import { createClient as createServerClient } from "@/lib/supabase/server";

const CHECKIN_TABLE = "tb_place_checkin";

const checkinRateLimiter = createFixedWindowRateLimiter({
  maxRequests: 12,
  maxTrackedClients: 1_000,
  windowMs: 60_000
});

function getOptionalSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

type DbCheckinRow = {
  id: string | number;
  place_key: string;
  place_title: string;
  tag: FieldCheckinTag;
  note: string | null;
  author_label: string | null;
  created_at: string;
};

/** 작성자 이름은 클라이언트 값을 믿지 않고, 로그인한 회원이면 서버에서 닉네임을 찾는다. */
async function resolveAuthorLabel(): Promise<string> {
  try {
    const supabase = await createServerClient();
    const {
      data: { user }
    } = await supabase.auth.getUser();
    if (!user) return "방문 이용자";
    const { data } = await supabase
      .from("tb_members")
      .select("nickname")
      .eq("id", user.id)
      .maybeSingle();
    const nickname = typeof data?.nickname === "string" ? data.nickname.trim().slice(0, 24) : "";
    return nickname || "방문 이용자";
  } catch {
    return "방문 이용자";
  }
}

function toItem(row: DbCheckinRow): PlaceFieldCheckinItem {
  return {
    id: String(row.id),
    placeKey: row.place_key,
    placeTitle: row.place_title,
    tag: row.tag,
    note: row.note,
    authorLabel: row.author_label,
    createdAt: row.created_at
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const placeKey = searchParams.get("placeKey")?.trim();
  if (!placeKey || placeKey.length > 120) {
    return NextResponse.json({ items: [], storage: "local_only" });
  }

  const supabase = getOptionalSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ items: [], storage: "local_only" });
  }

  try {
    const { data, error } = await supabase
      .from(CHECKIN_TABLE)
      .select("id, place_key, place_title, tag, note, author_label, created_at")
      .eq("place_key", placeKey)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error || !data) {
      return NextResponse.json({ items: [], storage: "local_only" });
    }

    const items = (data as DbCheckinRow[])
      .filter((row) => isValidFieldCheckinTag(row.tag))
      .map(toItem);

    return NextResponse.json({ items, storage: "supabase" });
  } catch {
    return NextResponse.json({ items: [], storage: "local_only" });
  }
}

export async function POST(request: Request) {
  try {
    const clientKey = await resolveChatClientKey(request).catch(() => "anonymous");
    const limit = checkinRateLimiter.enforce(`checkin:${clientKey}`);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "잠시 후 다시 인증해 주세요." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      placeKey?: unknown;
      placeTitle?: unknown;
      tag?: unknown;
      note?: unknown;
    };

    const placeKey = typeof body.placeKey === "string" ? body.placeKey.trim().slice(0, 120) : "";
    const placeTitle =
      typeof body.placeTitle === "string" ? body.placeTitle.trim().slice(0, 120) : "장소";
    if (!placeKey || !isValidFieldCheckinTag(body.tag)) {
      return NextResponse.json(
        { error: "올바른 현장 인증 항목을 선택해 주세요." },
        { status: 400 }
      );
    }

    const note = normalizeCheckinNote(body.note);
    const authorLabel = await resolveAuthorLabel();
    const createdAt = new Date().toISOString();

    const fallbackItem: PlaceFieldCheckinItem = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      placeKey,
      placeTitle,
      tag: body.tag,
      note,
      authorLabel,
      createdAt
    };

    const supabase = getOptionalSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ item: fallbackItem, storage: "local_only" });
    }

    const { data, error } = await supabase
      .from(CHECKIN_TABLE)
      .insert({
        place_key: placeKey,
        place_title: placeTitle,
        tag: body.tag,
        note,
        author_label: authorLabel
      })
      .select("id, place_key, place_title, tag, note, author_label, created_at")
      .single();

    if (error || !data) {
      return NextResponse.json({ item: fallbackItem, storage: "local_only" });
    }

    return NextResponse.json({ item: toItem(data as DbCheckinRow), storage: "supabase" });
  } catch {
    return NextResponse.json({ error: "현장 인증을 저장하지 못했어요." }, { status: 500 });
  }
}
