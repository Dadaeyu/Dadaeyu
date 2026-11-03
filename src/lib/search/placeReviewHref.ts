// 장소 상세 "리뷰 쓰기" 링크와, 비로그인일 때 그 링크를 담아 보내는 로그인 경로.
// 로그인 화면은 ?next= 값을 getSafeNextPath 로 읽어 로그인 후 그대로 이동하므로,
// next 안의 contentId·board 쿼리가 한 덩어리로 인코딩돼야 로그인 뒤에도 살아남는다.

/** "후기" 게시판 board_id */
export const REVIEW_BOARD_ID = 1;

export function buildPlaceReviewWritePath(contentId: string, boardId = REVIEW_BOARD_ID): string {
  const params = new URLSearchParams({ contentId: contentId.trim(), board: String(boardId) });
  return `/community/new?${params.toString()}`;
}

export function buildLoginHref(nextPath: string): string {
  const params = new URLSearchParams({ next: nextPath });
  return `/login?${params.toString()}`;
}

/** 현재 화면(경로+쿼리)으로 돌아오는 로그인 링크 — 지도에서 즐겨찾기 필터 등을 쓰려다 로그인할 때. */
export function buildLoginHrefForCurrentLocation(location: {
  pathname: string;
  search: string;
}): string {
  const path = location.pathname.startsWith("/") ? location.pathname : `/${location.pathname}`;
  return buildLoginHref(`${path}${location.search ?? ""}`);
}
