import { NextResponse } from "next/server";
import { normalizeEmail } from "@/lib/auth/email";
import { isEmailAvailable, isValidEmailFormat } from "@/lib/auth/email-availability";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";

export async function POST(request: Request) {
  const rate = checkRateLimit("auth-check-email", getClientIp(request), {
    limit: 15,
    windowMs: 60_000
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { available: false, error: "too_many_requests" },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  try {
    const body = await request.json();
    const email = normalizeEmail(String(body.email ?? ""));

    if (!isValidEmailFormat(email)) {
      return NextResponse.json({ available: false, error: "invalid_email" }, { status: 400 });
    }

    const available = await isEmailAvailable(email);
    return NextResponse.json({ available });
  } catch {
    return NextResponse.json({ error: "check_failed" }, { status: 500 });
  }
}
