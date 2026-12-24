import assert from "node:assert/strict";
import test from "node:test";
import {
  getVisibleAnswer,
  parseSuggestions,
  removeUnverifiedPhones,
  selectMentionedPlaces
} from "./agentAnswer.ts";

test("이어질 질문 표시는 도착하는 도중에도 말풍선에 보이지 않는다", () => {
  assert.equal(getVisibleAnswer("한밭수목원이 좋아요.\n["), "한밭수목원이 좋아요.");
  assert.equal(getVisibleAnswer("좋아요.\n[[다음]] 화장실은? | 주차는?"), "좋아요.");
  assert.equal(getVisibleAnswer("**과학관**을 권해요"), "과학관을 권해요");
});

test("이어질 질문은 괄호와 중복을 정리해 세 개까지 쓴다", () => {
  assert.deepEqual(
    parseSuggestions(
      "답\n[[다음]] 화장실은? | 화장실은? | [근처 밥집] | 커피 말고 밥집]] | 하나 더"
    ),
    ["화장실은?", "근처 밥집", "커피 말고 밥집"]
  );
  assert.deepEqual(parseSuggestions("표시가 없는 답"), []);
});

test("근거에 없는 전화번호는 답변에서 지우고, 확인된 번호는 그대로 둔다", () => {
  const evidence = '{"전화":"042-270-8452~3"} 접수: 1588-1668';
  assert.equal(
    removeUnverifiedPhones("042-270-8452나 1588-1668로 거세요.", evidence),
    "042-270-8452나 1588-1668로 거세요."
  );
  assert.equal(removeUnverifiedPhones("042-111-2222로 거세요.", evidence), "공식 안내처로 거세요.");
});

test("일정 답변의 카드는 방문 순서를 따른다", () => {
  const answer = "마지막 멜뷰만 조금 멀어요.\n\n오전 · 성심당\n빵을 사요.\n\n오후 · 멜뷰\n쉬어요.";
  assert.deepEqual(
    selectMentionedPlaces(answer, [{ title: "멜뷰" }, { title: "성심당" }]).map((p) => p.title),
    ["성심당", "멜뷰"]
  );
});

test("답변에 이름이 나온 장소만 나온 순서대로 카드로 고른다", () => {
  const places = [
    { title: "한밭수목원" },
    { title: "대전시립미술관" },
    { title: "대전시립미술관 열린수장고" },
    { title: "국립중앙과학관" }
  ];
  assert.deepEqual(
    selectMentionedPlaces("대전시립미술관 열린수장고를 보고 한밭 수목원에서 쉬어요", places).map(
      (place) => place.title
    ),
    ["대전시립미술관 열린수장고", "한밭수목원"]
  );
});
