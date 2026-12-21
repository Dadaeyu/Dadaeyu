/**
 * 게시글 목록 행에 붙일 "연결된 장소·코스 이름" 매핑.
 * 목록 API 가 장소(tb_place)·코스(tb_course) 이름을 한 번씩 묶어 조회한 뒤 이 함수로 붙인다.
 * 이름을 모르면 null — 화면은 null 이면 칩을 그리지 않는다.
 */
export type LinkedRefRow = { content_id?: string | number | null; course_id?: number | null };

export function uniqueLinkedIds(rows: LinkedRefRow[]): {
  contentIds: string[];
  courseIds: number[];
} {
  const contentIds = new Set<string>();
  const courseIds = new Set<number>();
  for (const row of rows) {
    if (row.content_id != null && String(row.content_id).trim()) {
      contentIds.add(String(row.content_id).trim());
    }
    if (row.course_id != null && Number.isFinite(Number(row.course_id))) {
      courseIds.add(Number(row.course_id));
    }
  }
  return { contentIds: [...contentIds], courseIds: [...courseIds] };
}

export type LinkedPlace = { name: string; image?: string | null };

export function linkedNamesOf(
  row: LinkedRefRow,
  places: Map<string, LinkedPlace>,
  courseNames: Map<number, string>
): { place_name: string | null; place_image: string | null; course_nm: string | null } {
  const contentId = row.content_id != null ? String(row.content_id).trim() : "";
  const courseId = row.course_id != null ? Number(row.course_id) : NaN;
  const place = contentId ? places.get(contentId) : undefined;
  return {
    place_name: place?.name.trim() || null,
    place_image: (place?.name.trim() && place.image?.trim()) || null,
    course_nm: (Number.isFinite(courseId) && courseNames.get(courseId)?.trim()) || null
  };
}
