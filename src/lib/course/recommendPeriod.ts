// AI 추천 코스를 "내 코스"로 저장할 때 붙일 여행 기간.
// /api/courses/recommend 응답에는 기간이 없어서, 추천 요청 때 고른 dateFrom/dateTo 를 카드에 붙여 둔다.
// 시작일만 고른 경우엔 코스 일수에 맞춰 종료일을 계산해 넣어 저장 후에도 기간이 비지 않게 한다.

function parseYmd(value?: string | null): Date | null {
  const v = value?.trim().slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(v)) return null;
  const [y, m, d] = v.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
    ? date
    : null;
}

function toYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolveRecommendedCoursePeriod(
  dateFrom: string | null | undefined,
  dateTo: string | null | undefined,
  dayCount: number
): { startDate?: string; endDate?: string } {
  const from = parseYmd(dateFrom);
  const to = parseYmd(dateTo);
  if (from && to) {
    return to < from
      ? { startDate: toYmd(to), endDate: toYmd(from) }
      : { startDate: toYmd(from), endDate: toYmd(to) };
  }
  const start = from ?? to;
  if (!start) return {};
  if (!from && to) return { startDate: toYmd(to), endDate: toYmd(to) };
  const days = Number.isInteger(dayCount) && dayCount > 0 ? dayCount : 1;
  const end = new Date(start.getTime() + (days - 1) * 86_400_000);
  return { startDate: toYmd(start), endDate: toYmd(end) };
}
