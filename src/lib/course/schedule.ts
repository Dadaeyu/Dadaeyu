// 코스 일정(장소별 시작/종료 시각) 검증·기본값 계산 — 편집 화면과 테스트가 함께 쓰는 순수 로직.
// 시각은 tb_course_detail.starthour/endhour 와 같은 "정시(0~23)" 정수다. 자정을 넘기는 일정은
// 저장 형식상 표현할 수 없으므로(종료 23시가 마지막), 종료 시각은 항상 시작 시각보다 늦어야 한다.

export const FIRST_HOUR = 0;
export const LAST_HOUR = 23;
/** 새 장소를 처음 추가할 때 기본 시작 시각 */
export const DEFAULT_FIRST_START_HOUR = 9;

export interface ScheduleSlot {
  startHour: number;
  endHour: number;
}

export interface ScheduleDayInput {
  day: number;
  places: Array<ScheduleSlot & { name: string }>;
}

export interface ScheduleIssue {
  day: number;
  /** Day 안에서 1부터 시작하는 순서 */
  order: number;
  name: string;
  message: string;
}

function isHour(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= FIRST_HOUR &&
    value <= LAST_HOUR
  );
}

/** 시작 < 종료, 둘 다 0~23 정수일 때만 유효 */
export function isValidHourRange(startHour: unknown, endHour: unknown): boolean {
  return isHour(startHour) && isHour(endHour) && endHour > startHour;
}

/** 저장 전에 막아야 할 시각 오류 목록. 비어 있으면 저장 가능. */
export function findScheduleIssues(days: ScheduleDayInput[]): ScheduleIssue[] {
  const issues: ScheduleIssue[] = [];
  for (const day of days) {
    day.places.forEach((place, index) => {
      if (isValidHourRange(place.startHour, place.endHour)) return;
      const message =
        !isHour(place.startHour) || !isHour(place.endHour)
          ? "시각을 다시 골라 주세요."
          : place.endHour === place.startHour
            ? "종료 시각이 시작 시각과 같아요."
            : "종료 시각이 시작 시각보다 빨라요.";
      issues.push({ day: day.day, order: index + 1, name: place.name, message });
    });
  }
  return issues;
}

/** 화면 상단 오류 문구 — 첫 문제 위치를 콕 집고, 나머지는 개수로만 알린다. */
export function describeScheduleIssues(issues: ScheduleIssue[]): string | null {
  if (issues.length === 0) return null;
  const first = issues[0];
  const rest = issues.length > 1 ? ` 외 ${issues.length - 1}곳도 확인이 필요해요.` : "";
  return `Day ${first.day} ${first.order}번째 장소(${first.name}): ${first.message}${rest}`;
}

/** 바로 앞 장소 종료 시각에 이어 붙일 새 장소의 기본 시간대(1시간). 항상 유효한 범위를 돌려준다. */
export function defaultSlotAfter(previousEndHour?: number | null): ScheduleSlot {
  const base = isHour(previousEndHour) ? previousEndHour : DEFAULT_FIRST_START_HOUR;
  const startHour = Math.min(base, LAST_HOUR - 1);
  return { startHour, endHour: startHour + 1 };
}

/** 시작 시각을 바꿨을 때 종료가 같거나 빨라지면 1시간 뒤로 밀어 준다(23시 시작은 그대로 두고 검증에 맡긴다). */
export function adjustSlotForStart(slot: ScheduleSlot, nextStartHour: number): ScheduleSlot {
  if (slot.endHour > nextStartHour) return { startHour: nextStartHour, endHour: slot.endHour };
  return { startHour: nextStartHour, endHour: Math.min(nextStartHour + 1, LAST_HOUR) };
}

/** 시작 시각 선택지: 0~22시(23시에 시작하면 같은 날 안에 끝낼 수 없다). 기존 값은 항상 포함. */
export function startHourOptions(current?: number): number[] {
  const hours = Array.from({ length: LAST_HOUR }, (_, h) => h);
  if (isHour(current) && !hours.includes(current)) hours.push(current);
  return hours;
}

/** 종료 시각 선택지: 시작 다음 시각~23시. 예전에 저장된 잘못된 값도 화면에 보이도록 포함한다. */
export function endHourOptions(startHour: number, current?: number): number[] {
  const from = isHour(startHour) ? startHour + 1 : FIRST_HOUR + 1;
  const hours: number[] = [];
  for (let h = from; h <= LAST_HOUR; h += 1) hours.push(h);
  if (isHour(current) && !hours.includes(current)) hours.unshift(current);
  return hours;
}
