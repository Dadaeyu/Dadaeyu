// 코스 카드 미리보기(사진 콜라주 / 경유지 경로) 도우미 — 순수 함수(테스트에서 직접 import).

export interface CoursePreviewStop {
  name: string;
  image: string | null;
  categoryCode: string | null;
  /** 코스 요약(직선거리·접근성 확인 수)용 — 목록 카드에서 Day 안 구간을 계산한다. */
  day?: number;
  lat?: number;
  lng?: number;
  contentId?: string | null;
}

export interface CoursePreviewDetailRow {
  course_id: number;
  day: number;
  detail_id?: number | null;
  place_id: number;
}

export interface CoursePreviewPlaceRow {
  place_id: number;
  title: string | null;
  firstimage?: string | null;
  lclssystm1?: string | null;
  mapx?: string | number | null;
  mapy?: string | number | null;
  contentid?: string | number | null;
}

function coord(value: string | number | null | undefined): number | undefined {
  if (value == null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

/** 이미지 주소 정리 — 빈 값은 null, `//`·http 관광공사 이미지는 https 로 올린다. */
export function normalizeCourseImage(source: string | null | undefined): string | null {
  const trimmed = source?.trim();
  if (!trimmed) return null;
  const withScheme = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
  if (withScheme.startsWith("/")) return withScheme;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.protocol === "http:" && url.hostname === "tong.visitkorea.or.kr") {
      url.protocol = "https:";
    }
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * 코스별 경유지를 Day → 등록 순서로 정렬해 묶는다. 장소 행이 없는(삭제된) 경유지는 건너뛴다.
 */
export function buildCoursePreviewStops(
  rows: readonly CoursePreviewDetailRow[],
  places: ReadonlyMap<number, CoursePreviewPlaceRow>
): Map<number, CoursePreviewStop[]> {
  const sorted = [...rows].sort(
    (a, b) => a.course_id - b.course_id || a.day - b.day || (a.detail_id ?? 0) - (b.detail_id ?? 0)
  );
  const result = new Map<number, CoursePreviewStop[]>();
  for (const row of sorted) {
    const place = places.get(row.place_id);
    if (!place) continue;
    const list = result.get(row.course_id) ?? [];
    list.push({
      name: place.title?.trim() || "장소",
      image: normalizeCourseImage(place.firstimage),
      categoryCode: place.lclssystm1 ?? null,
      day: row.day,
      lat: coord(place.mapy),
      lng: coord(place.mapx),
      contentId: place.contentid != null && place.contentid !== "" ? String(place.contentid) : null
    });
    result.set(row.course_id, list);
  }
  return result;
}

/** 콜라주에 쓸 사진 — 중복 없이 앞에서부터 최대 max 장. */
export function pickCollageImages(stops: readonly CoursePreviewStop[], max = 3): string[] {
  const images: string[] = [];
  for (const stop of stops) {
    if (stop.image && !images.includes(stop.image)) images.push(stop.image);
    if (images.length >= max) break;
  }
  return images;
}

/**
 * 경로 미리보기에 그릴 경유지 — 앞에서 visible 개만 보여주고 나머지는 "+N" 으로 접는다.
 */
export function summarizeRouteStops<T>(
  stops: readonly T[],
  visible = 4
): { shown: T[]; hiddenCount: number } {
  if (stops.length <= visible) return { shown: [...stops], hiddenCount: 0 };
  return { shown: stops.slice(0, visible - 1), hiddenCount: stops.length - (visible - 1) };
}
