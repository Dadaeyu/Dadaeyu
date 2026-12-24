import { timingSafeEqual } from "node:crypto";

type BucketEntry = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Map<string, BucketEntry>>();
const MAX_KEYS_PER_BUCKET = 2000;

/**
 * 경량 서버 메모리 기반 요청 속도 제한기.
 * 서버리스 인스턴스 내 단기 봇·스크래핑 폭주를 완화한다.
 */
export function checkRateLimit(
  bucketName: string,
  key: string,
  options: { limit: number; windowMs: number; now?: number }
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = options.now ?? Date.now();
  let bucket = buckets.get(bucketName);
  if (!bucket) {
    bucket = new Map<string, BucketEntry>();
    buckets.set(bucketName, bucket);
  }

  if (bucket.size >= MAX_KEYS_PER_BUCKET) {
    for (const [k, entry] of bucket.entries()) {
      if (entry.resetAt <= now) bucket.delete(k);
    }
    if (bucket.size >= MAX_KEYS_PER_BUCKET) {
      const oldestKey = bucket.keys().next().value;
      if (oldestKey !== undefined) bucket.delete(oldestKey);
    }
  }

  const current = bucket.get(key);
  if (!current || current.resetAt <= now) {
    bucket.set(key, { count: 1, resetAt: now + options.windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, options.limit - 1),
      retryAfterSec: 0
    };
  }

  if (current.count >= options.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000))
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, options.limit - current.count),
    retryAfterSec: 0
  };
}

export function resetRateLimitBucketsForTest() {
  buckets.clear();
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

/**
 * JSON-LD `<script type="application/ld+json">` 삽입 시 `</script>` 탈출(XSS)을 방지한다.
 */
export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</gu, "\\u003c")
    .replace(/>/gu, "\\u003e")
    .replace(/&/gu, "\\u0026");
}

/**
 * `Authorization: Bearer <secret>` 헤더를 상수 시간(timing-safe)으로 비교한다.
 */
export function timingSafeBearerMatch(authHeader: string | null, secret: string): boolean {
  if (!authHeader || !secret) return false;
  const expected = `Bearer ${secret}`;
  const actualBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}
