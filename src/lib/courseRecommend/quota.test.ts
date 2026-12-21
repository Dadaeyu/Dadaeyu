import assert from "node:assert/strict";
import test from "node:test";
import { runWithReservedQuota } from "./quota.ts";

function tracker() {
  const calls: string[] = [];
  return {
    calls,
    reserve: async () => {
      calls.push("reserve");
      return { used: 1 };
    },
    release: async () => {
      calls.push("release");
    }
  };
}

test("코스를 받은 경우에만 이용 횟수를 그대로 둔다", async () => {
  const t = tracker();
  const result = await runWithReservedQuota({ ...t, work: async () => ["코스"] });
  assert.deepEqual(t.calls, ["reserve"]);
  assert.deepEqual(result, { ok: true, value: ["코스"], usage: { used: 1 } });
});

test("AI 응답이 없거나(null) 쓸 코스가 0개면 차감분을 되돌린다", async () => {
  for (const value of [null, []]) {
    const t = tracker();
    const result = await runWithReservedQuota({ ...t, work: async () => value });
    assert.deepEqual(t.calls, ["reserve", "release"]);
    assert.deepEqual(result, { ok: false, released: true });
  }
});

test("AI 호출이 예외(시간 초과 등)로 끝나도 되돌리고 예외는 그대로 전달한다", async () => {
  const t = tracker();
  await assert.rejects(
    runWithReservedQuota({
      ...t,
      work: async () => {
        throw Object.assign(new Error("timeout"), { name: "AbortError" });
      }
    }),
    /timeout/u
  );
  assert.deepEqual(t.calls, ["reserve", "release"]);
});

test("되돌리기 RPC가 실패해도 사용자 응답은 막지 않고 released=false 로 알린다", async () => {
  const result = await runWithReservedQuota({
    reserve: async () => ({ used: 1 }),
    release: async () => {
      throw new Error("rpc missing");
    },
    work: async () => null
  });
  assert.deepEqual(result, { ok: false, released: false });
});

test("예약 단계(한도 초과)에서 실패하면 작업을 시작하지 않는다", async () => {
  let worked = false;
  await assert.rejects(
    runWithReservedQuota({
      reserve: async () => {
        throw new Error("limit");
      },
      release: async () => {},
      work: async () => {
        worked = true;
        return ["x"];
      }
    }),
    /limit/u
  );
  assert.equal(worked, false);
});
