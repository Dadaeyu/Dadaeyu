export type FieldCheckinTag = "step_free_ok" | "toilet_ok" | "slope_caution" | "elevator_issue";

export type FieldCheckinTone = "confirmed" | "restricted";

export interface FieldCheckinOption {
  tag: FieldCheckinTag;
  label: string;
  shortLabel: string;
  tone: FieldCheckinTone;
}

export const FIELD_CHECKIN_OPTIONS: readonly FieldCheckinOption[] = [
  {
    tag: "step_free_ok",
    label: "경사로·출입 OK",
    shortLabel: "출입 OK",
    tone: "confirmed"
  },
  {
    tag: "toilet_ok",
    label: "장애인 화장실 OK",
    shortLabel: "화장실 OK",
    tone: "confirmed"
  },
  {
    tag: "slope_caution",
    label: "턱·경사 주의",
    shortLabel: "턱·경사 주의",
    tone: "restricted"
  },
  {
    tag: "elevator_issue",
    label: "엘리베이터·공사 주의",
    shortLabel: "시설 주의",
    tone: "restricted"
  }
] as const;

const VALID_TAGS = new Set<string>(FIELD_CHECKIN_OPTIONS.map((item) => item.tag));

export function isValidFieldCheckinTag(value: unknown): value is FieldCheckinTag {
  return typeof value === "string" && VALID_TAGS.has(value);
}

export interface PlaceFieldCheckinItem {
  id: string;
  placeKey: string;
  placeTitle: string;
  tag: FieldCheckinTag;
  note: string | null;
  createdAt: string;
  authorLabel?: string | null;
}

export interface FieldCheckinSummary {
  totalCount: number;
  confirmedCount: number;
  cautionCount: number;
  latestAt: string | null;
  countsByTag: Record<FieldCheckinTag, number>;
}

export const FIELD_CHECKIN_MAX_NOTE_LENGTH = 80;
const LOCAL_STORAGE_PREFIX = "dadaeyu-field-checkins:v1:";

export function normalizeCheckinNote(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, FIELD_CHECKIN_MAX_NOTE_LENGTH);
}

export function summarizeFieldCheckins(
  items: readonly PlaceFieldCheckinItem[]
): FieldCheckinSummary {
  const countsByTag: Record<FieldCheckinTag, number> = {
    step_free_ok: 0,
    toilet_ok: 0,
    slope_caution: 0,
    elevator_issue: 0
  };
  let confirmedCount = 0;
  let cautionCount = 0;
  let latestAt: string | null = null;
  let latestMs = -Infinity;

  for (const item of items) {
    countsByTag[item.tag] = (countsByTag[item.tag] ?? 0) + 1;
    const option = FIELD_CHECKIN_OPTIONS.find((opt) => opt.tag === item.tag);
    if (option?.tone === "confirmed") confirmedCount += 1;
    else cautionCount += 1;

    const ms = Date.parse(item.createdAt);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestAt = item.createdAt;
    }
  }

  return {
    totalCount: items.length,
    confirmedCount,
    cautionCount,
    latestAt,
    countsByTag
  };
}

export function formatRelativeCheckinTime(isoDate: string, nowMs = Date.now()): string {
  const targetMs = Date.parse(isoDate);
  if (!Number.isFinite(targetMs)) return "최근";
  const diffSec = Math.max(0, Math.floor((nowMs - targetMs) / 1000));
  if (diffSec < 60) return "방금 전";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay}일 전`;
  const diffMonth = Math.floor(diffDay / 30);
  return `${diffMonth}개월 전`;
}

export function mergeCheckins(
  primary: readonly PlaceFieldCheckinItem[],
  secondary: readonly PlaceFieldCheckinItem[]
): PlaceFieldCheckinItem[] {
  const map = new Map<string, PlaceFieldCheckinItem>();
  for (const item of [...primary, ...secondary]) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values())
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, 30);
}

export function loadLocalPlaceCheckins(placeKey: string): PlaceFieldCheckinItem[] {
  if (typeof window === "undefined" || !placeKey) return [];
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${placeKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PlaceFieldCheckinItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as PlaceFieldCheckinItem).id === "string" &&
        isValidFieldCheckinTag((item as PlaceFieldCheckinItem).tag)
    );
  } catch {
    return [];
  }
}

export function saveLocalPlaceCheckins(
  placeKey: string,
  items: readonly PlaceFieldCheckinItem[]
): void {
  if (typeof window === "undefined" || !placeKey) return;
  try {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${placeKey}`, JSON.stringify(items.slice(0, 30)));
  } catch {
    // ignore storage quota errors
  }
}
