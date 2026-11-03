import assert from "node:assert/strict";
import test from "node:test";
import { getSafeNextPath } from "../auth/paths.ts";
import {
  buildLoginHref,
  buildLoginHrefForCurrentLocation,
  buildPlaceReviewWritePath
} from "./placeReviewHref.ts";

test("리뷰 쓰기 → 로그인 → 복귀 경로에 장소와 게시판이 그대로 남는다", () => {
  const nextPath = buildPlaceReviewWritePath(" 126508 ");
  assert.equal(nextPath, "/community/new?contentId=126508&board=1");

  const loginHref = buildLoginHref(nextPath);
  const loginUrl = new URL(loginHref, "https://example.test");
  assert.equal(loginUrl.pathname, "/login");
  // 로그인 화면이 읽는 방식 그대로 되돌렸을 때 원래 경로와 같아야 한다.
  assert.equal(getSafeNextPath(loginUrl.searchParams.get("next")), nextPath);
  // &board= 가 로그인 URL 의 별도 쿼리로 새어 나가면 안 된다.
  assert.equal(loginUrl.searchParams.get("board"), null);
});

test("현재 지도 위치로 돌아오는 로그인 링크", () => {
  const href = buildLoginHrefForCurrentLocation({
    pathname: "/map",
    search: "?contentId=1&theme=NA"
  });
  const url = new URL(href, "https://example.test");
  assert.equal(getSafeNextPath(url.searchParams.get("next")), "/map?contentId=1&theme=NA");
});
