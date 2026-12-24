/** AI가 고른 장소 목록에 사용자가 꼭 넣어 달라고 한 장소가 빠졌으면, 개수를 유지한 채 채워 넣는다. */
export function ensureRequiredPlace(placeIds: readonly number[], requiredPlaceId: number | null) {
  if (requiredPlaceId == null || placeIds.includes(requiredPlaceId)) return [...placeIds];
  return [requiredPlaceId, ...(placeIds.length > 3 ? placeIds.slice(0, -1) : placeIds)];
}
