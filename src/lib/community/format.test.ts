import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCommunityMetaSpeech,
  formatCommunityAuthorName,
  formatCommunityDateForSpeech,
  formatCommunityListDate,
  formatCommunityDateTimeForSpeech
} from "./format.ts";

// 로컬 시간 기준으로 만든 날짜를 ISO로 넘겨, 실행 환경 시간대와 상관없이 같은 결과를 확인한다.
const iso = (y: number, m: number, d: number, h: number, min: number) =>
  new Date(y, m - 1, d, h, min).toISOString();

test("읽어주기용 일시는 기호 없이 '년 월 일 오전/오후 시 분'으로 풀어 쓴다 (QA: 이천이십육년년…13대 23 재현)", () => {
  const spoken = formatCommunityDateTimeForSpeech(iso(2026, 8, 11, 13, 23));
  assert.equal(spoken, "2026년 8월 11일 오후 1시 23분");
  assert.doesNotMatch(spoken, /[.:]/);
  assert.doesNotMatch(spoken, /년년/);
});

test("자정·정오·정각을 자연스럽게 읽는다", () => {
  assert.equal(
    formatCommunityDateTimeForSpeech(iso(2026, 1, 2, 0, 5)),
    "2026년 1월 2일 오전 12시 5분"
  );
  assert.equal(
    formatCommunityDateTimeForSpeech(iso(2026, 1, 2, 12, 0)),
    "2026년 1월 2일 오후 12시"
  );
  assert.equal(formatCommunityDateTimeForSpeech(iso(2026, 1, 2, 9, 0)), "2026년 1월 2일 오전 9시");
});

test("날짜가 없거나 잘못되면 빈 문자열", () => {
  assert.equal(formatCommunityDateTimeForSpeech(null), "");
  assert.equal(formatCommunityDateTimeForSpeech("not-a-date"), "");
  assert.equal(formatCommunityDateForSpeech(undefined), "");
  assert.equal(formatCommunityDateForSpeech(iso(2026, 11, 3, 10, 0)), "2026년 11월 3일");
});

test("게시글 메타 문장은 제목, 등급, 작성자, 작성 일시 순서이고 빈 조각은 건너뛴다", () => {
  assert.equal(
    buildCommunityMetaSpeech({
      title: "휠체어로 간 한밭수목원",
      level: "새싹 등급",
      author: "다대유",
      createdAt: iso(2026, 8, 11, 13, 23)
    }),
    "휠체어로 간 한밭수목원, 새싹 등급, 작성자 다대유, 2026년 8월 11일 오후 1시 23분 작성"
  );
  assert.equal(
    buildCommunityMetaSpeech({ author: "다대유", createdAt: null, extra: ["", "좋아요"] }),
    "작성자 다대유, 좋아요"
  );
});

test("목록 일시는 오늘이면 시각, 올해면 월.일, 그 외엔 연.월.일로 줄인다", () => {
  const now = new Date(2026, 10, 3, 15, 0);
  assert.equal(formatCommunityListDate(iso(2026, 11, 3, 9, 5), now), "09:05");
  assert.equal(formatCommunityListDate(iso(2026, 9, 20, 12, 51), now), "09.20");
  assert.equal(formatCommunityListDate(iso(2025, 12, 31, 23, 0), now), "2025.12.31");
  assert.equal(formatCommunityListDate("", now), "");
});

test("탈퇴 회원 자리표시 닉네임은 '탈퇴한 사용자'로 보인다", () => {
  assert.equal(formatCommunityAuthorName("deleted_7bf986f6b749"), "탈퇴한 사용자");
  assert.equal(formatCommunityAuthorName("Deleted_abc"), "탈퇴한 사용자");
  assert.equal(formatCommunityAuthorName(" 다대유 "), "다대유");
});

test("목록 상대 시간: 분·시간·일 전, 1주 이후엔 날짜", async () => {
  const { formatCommunityRelativeTime } = await import("./format.ts");
  const now = new Date(2026, 10, 3, 12, 0);
  assert.equal(formatCommunityRelativeTime(iso(2026, 11, 3, 12, 0), now), "방금 전");
  assert.equal(formatCommunityRelativeTime(iso(2026, 11, 3, 11, 15), now), "45분 전");
  assert.equal(formatCommunityRelativeTime(iso(2026, 11, 3, 2, 0), now), "10시간 전");
  assert.equal(formatCommunityRelativeTime(iso(2026, 10, 31, 12, 0), now), "3일 전");
  assert.equal(formatCommunityRelativeTime(iso(2026, 9, 20, 12, 0), now), "09.20");
  assert.equal(formatCommunityRelativeTime("", now), "");
});

test("이벤트 D-day: 예정·진행·당일·종료·기간 없음", async () => {
  const { getCommunityEventDday } = await import("./format.ts");
  const label = "2026.11.01 ~ 2026.11.10";
  assert.equal(getCommunityEventDday(label, "2026-10-29").label, "오픈 D-3");
  assert.equal(getCommunityEventDday(label, "2026-11-03").label, "D-7");
  assert.equal(getCommunityEventDday(label, "2026-11-10").label, "D-DAY");
  assert.equal(getCommunityEventDday(label, "2026-11-11").state, "ended");
  assert.equal(getCommunityEventDday("", "2026-11-11").state, "none");
  assert.equal(getCommunityEventDday("2026.11.01 ~", "2026-11-05").label, "진행중");
});
