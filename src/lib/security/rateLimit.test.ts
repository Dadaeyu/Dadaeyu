import assert from "node:assert/strict";
import test from "node:test";
import {
  checkRateLimit,
  getClientIp,
  resetRateLimitBucketsForTest,
  safeJsonLdStringify,
  timingSafeBearerMatch
} from "./rateLimit.ts";

test("safeJsonLdStringify 는 script 태그 탈출 문자를 안전하게 이스케이프한다", () => {
  const output = safeJsonLdStringify({
    name: "테스트</script><script>alert(1)</script>&test"
  });
  assert.doesNotMatch(output, /<\/script>/iu);
  assert.match(output, /\\u003c\/script\\u003e/u);
  assert.match(output, /\\u0026test/u);
});

test("timingSafeBearerMatch 는 정확히 일치하는 Bearer 토큰만 통과시킨다", () => {
  assert.equal(timingSafeBearerMatch("Bearer secret-123", "secret-123"), true);
  assert.equal(timingSafeBearerMatch("Bearer secret-124", "secret-123"), false);
  assert.equal(timingSafeBearerMatch("secret-123", "secret-123"), false);
  assert.equal(timingSafeBearerMatch(null, "secret-123"), false);
  assert.equal(timingSafeBearerMatch("Bearer ", ""), false);
});

test("checkRateLimit 은 윈도우 내 허용 횟수를 초과하면 차단하고 만료 후 다시 허용한다", () => {
  resetRateLimitBucketsForTest();
  const t0 = 1_700_000_000_000;

  assert.equal(
    checkRateLimit("test", "1.2.3.4", { limit: 2, windowMs: 60_000, now: t0 }).allowed,
    true
  );
  assert.equal(
    checkRateLimit("test", "1.2.3.4", { limit: 2, windowMs: 60_000, now: t0 + 1000 }).allowed,
    true
  );
  const blocked = checkRateLimit("test", "1.2.3.4", { limit: 2, windowMs: 60_000, now: t0 + 2000 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 57);

  const afterWindow = checkRateLimit("test", "1.2.3.4", {
    limit: 2,
    windowMs: 60_000,
    now: t0 + 61_000
  });
  assert.equal(afterWindow.allowed, true);
});

test("getClientIp 는 x-forwarded-for 첫 번째 IP 를 추출한다", () => {
  const req = new Request("https://example.com", {
    headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" }
  });
  assert.equal(getClientIp(req), "203.0.113.5");
});
