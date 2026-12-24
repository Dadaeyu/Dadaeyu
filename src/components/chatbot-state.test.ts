import assert from "node:assert/strict";
import test from "node:test";
import {
  CHAT_ANSWER_TIMEOUT_MS,
  CHAT_AUTO_READ_STORAGE_KEY,
  CHAT_SLOW_NOTICE_MS,
  chooseChatSpeechEngine,
  getChatHeaderStatus,
  getChatWaitingMessage,
  readStoredAutoRead,
  resolveInitialAutoRead,
  writeStoredAutoRead,
  splitPhoneNumbers
} from "./chatbot-state.ts";

const idle = {
  isLoading: false,
  isSlow: false,
  isConversationMode: false,
  isListening: false,
  isSpeaking: false,
  isAutoReadEnabled: false
};

test("답변을 기다리는 동안 상단 상태는 '질문을 기다리고 있어요'가 아니다", () => {
  assert.equal(getChatHeaderStatus({ ...idle, isLoading: true }), "답변을 준비하고 있어요");
  assert.equal(
    getChatHeaderStatus({ ...idle, isLoading: true, isSlow: true, isAutoReadEnabled: true }),
    "답변이 늦어지고 있어요"
  );
  assert.equal(getChatHeaderStatus(idle), "질문을 기다리고 있어요");
  assert.equal(getChatHeaderStatus({ ...idle, isSpeaking: true }), "답변을 읽고 있어요");
  assert.equal(
    getChatHeaderStatus({ ...idle, isConversationMode: true, isListening: true }),
    "대화 모드로 듣는 중"
  );
});

test("대기 시간이 길어지면 경과 초와 자동 중단 시점을 알려준다", () => {
  assert.deepEqual(getChatWaitingMessage(3_000), {
    slow: false,
    elapsedSeconds: 3,
    text: "다유가 답변을 준비하고 있어요"
  });
  const slow = getChatWaitingMessage(CHAT_SLOW_NOTICE_MS + 2_400);
  assert.equal(slow.slow, true);
  assert.equal(slow.elapsedSeconds, 17);
  // 낭독 문구는 매초 바뀌지 않는다.
  assert.equal(getChatWaitingMessage(CHAT_SLOW_NOTICE_MS + 9_000).text, slow.text);
  assert.match(slow.text, new RegExp(`${CHAT_ANSWER_TIMEOUT_MS / 1000}초가 지나면`, "u"));
  assert.equal(getChatWaitingMessage(-50).slow, false);
  assert.ok(CHAT_SLOW_NOTICE_MS < CHAT_ANSWER_TIMEOUT_MS);
});

test("자동 읽기 선택은 탭에 저장되지만 전역 음성 읽어주기 변경을 우선한다", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value)
  };
  assert.equal(readStoredAutoRead(storage), null);
  assert.equal(resolveInitialAutoRead(null, true), true);

  writeStoredAutoRead(storage, { autoRead: true, readAloud: false });
  assert.deepEqual(readStoredAutoRead(storage), { autoRead: true, readAloud: false });
  assert.equal(resolveInitialAutoRead(readStoredAutoRead(storage), false), true);
  // 그 뒤 전역 설정을 켰다 끄는 등 바뀌었으면 전역 설정을 따른다.
  assert.equal(resolveInitialAutoRead(readStoredAutoRead(storage), true), true);
  writeStoredAutoRead(storage, { autoRead: false, readAloud: true });
  assert.equal(resolveInitialAutoRead(readStoredAutoRead(storage), true), false);
  assert.equal(resolveInitialAutoRead(readStoredAutoRead(storage), false), false);

  values.set(CHAT_AUTO_READ_STORAGE_KEY, "{broken");
  assert.equal(readStoredAutoRead(storage), null);
  const blocked = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    }
  };
  assert.equal(readStoredAutoRead(blocked), null);
  assert.doesNotThrow(() => writeStoredAutoRead(blocked, { autoRead: true, readAloud: true }));
});

test("서버 음성이 없으면 브라우저 음성으로 답변을 읽는다", () => {
  assert.equal(chooseChatSpeechEngine(true, true), "server");
  assert.equal(chooseChatSpeechEngine(false, true), "browser");
  assert.equal(chooseChatSpeechEngine(false, false), null);
});

test("글 속 전화번호만 걸 수 있는 번호로 나눈다", () => {
  const tels = (text: string) => splitPhoneNumbers(text).flatMap((part) => part.tel ?? []);
  assert.deepEqual(tels("1588-1668이나 042-612-1010으로 거세요."), ["15881668", "0426121010"]);
  assert.deepEqual(tels("위급하면 119, 힘들면 109에 전화해요."), ["119", "109"]);
  assert.deepEqual(tels("109번 버스로 119m 이동, 요금 32,119원"), []);
});
