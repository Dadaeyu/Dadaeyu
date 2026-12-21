import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("./Course.tsx", import.meta.url), "utf8");

test("코스 보기 경로안내는 코스 지도에서 출발지 검색을 연다", () => {
  assert.match(source, /usePlaceRouteGuide/u);
  assert.match(source, /onBeginRoute=/u);
  assert.match(source, /!isEditing && coursePlaceDestination/u);
  assert.doesNotMatch(source, /buildPlaceRouteMapHref/u);
  assert.match(source, /placeRouteActive \? routePath/u);
  assert.match(source, /routeOrigin && placeRouteActive/u);
});

test("커뮤니티에서 연 코스 상세 뒤로가기는 그 게시글로 돌아간다", () => {
  assert.match(source, /parseCommunityPostReturnPath/u);
  assert.match(source, /communityReturnPath/u);
  assert.match(source, /router\.replace\(communityReturnPath\)/u);
});

test("코스 편집 장소 추가 검색에는 경로안내를 넘기지 않는다", () => {
  const placeSearchBlock = source.slice(
    source.indexOf("{placeSearchOpen ?"),
    source.indexOf(") : selectedSearchPlace ?")
  );
  assert.match(placeSearchBlock, /detailAction=\{addPlaceFromSearch\}/u);
  assert.doesNotMatch(placeSearchBlock, /onBeginRoute=/u);
});

test("코스 카드 링크는 완결된 읽기 문구를 달아 별점·즐겨찾기 숫자가 붙어 읽히지 않게 한다", () => {
  const count = source.match(/aria-label=\{buildCourseCardSpokenLabel\(/gu)?.length ?? 0;
  assert.equal(count, 3, "공유·추천·내 코스 카드 모두");
});

test("코스 저장 전에 장소별 시작/종료 시각을 검증한다", () => {
  const saveBlock = source.slice(
    source.indexOf("const handleSave = async"),
    source.indexOf("// 기존 코스 편집")
  );
  assert.match(saveBlock, /scheduleIssues\.length > 0/u);
  assert.match(source, /findScheduleIssues\(editDays\)/u);
  assert.doesNotMatch(source, /addOneHour/u);
});

test("기존 코스 편집 저장은 원자적 RPC 하나로 처리한다", () => {
  assert.match(source, /rpc\("update_course_with_details"/u);
  assert.doesNotMatch(source, /from\("tb_course_detail"\)\s*\.delete\(\)/u);
});

test("코스 보기에서 장소 사이마다 대중교통 길찾기 링크와 접근성 안내를 보여준다", () => {
  assert.match(source, /buildCourseLegs\(currentPlaces\)/u);
  assert.match(source, /href=\{buildKakaoTransitWebUrl\(leg\)\}/u);
  assert.match(source, /저상버스/u);
});

test("음성 읽어주기 중 모바일 카카오맵 안내 시작은 읽기가 끝난 뒤 넘어간다", () => {
  assert.match(source, /readAloud && isMobileUserAgent\(\)/u);
  assert.match(source, /await waitForSpeechToFinish\(\)/u);
});
