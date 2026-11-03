// 코스 추천 하루 이용 횟수 — "결과를 실제로 받은 경우에만 차감"을 보장하는 순수 흐름 제어.
// 예약(reserve)은 AI 호출 직전에 하고, 작업이 결과 없이 끝나거나(null/빈 배열) 예외로 끝나면
// 반드시 되돌린다(release). release 자체 실패는 사용자 응답을 막지 않도록 삼킨다.

export async function runWithReservedQuota<TUsage, T>(options: {
  reserve: () => Promise<TUsage>;
  release: () => Promise<void>;
  work: () => Promise<T | null | undefined>;
  /** 결과가 "받을 만한 결과"인지. 기본: null/undefined/빈 배열이 아니면 성공 */
  isUsable?: (value: T) => boolean;
}): Promise<{ ok: true; value: T; usage: TUsage } | { ok: false; released: boolean }> {
  const usage = await options.reserve();
  const safeRelease = async () => {
    try {
      await options.release();
      return true;
    } catch {
      return false;
    }
  };

  let value: T | null | undefined;
  try {
    value = await options.work();
  } catch (error) {
    await safeRelease();
    throw error;
  }

  const usable =
    value != null &&
    (options.isUsable ? options.isUsable(value) : !(Array.isArray(value) && value.length === 0));
  if (!usable) {
    return { ok: false, released: await safeRelease() };
  }
  return { ok: true, value: value as T, usage };
}
