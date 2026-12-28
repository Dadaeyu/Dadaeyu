/**
 * 다유 챗봇의 순수 상태 판정 로직. 컴포넌트 밖에 두어 node:test로 검증한다.
 */

/** 이 시간이 지나면 "늦어지고 있어요" 안내와 함께 취소를 권한다. */
export const CHAT_SLOW_NOTICE_MS = 15_000;
/** 클라이언트가 답변을 기다리는 최대 시간. 지나면 요청을 끊고 입력창을 되돌린다. */
export const CHAT_ANSWER_TIMEOUT_MS = 90_000;

export const CHAT_AUTO_READ_STORAGE_KEY = "dadaeyu.chat.autoRead.v1";

export type ChatHeaderStatusInput = {
  isLoading: boolean;
  isSlow: boolean;
  isConversationMode: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  isAutoReadEnabled: boolean;
};

/** 챗봇 상단 상태 문구. 답변 대기 중에는 절대 "질문을 기다리고 있어요"를 보이지 않는다. */
export function getChatHeaderStatus({
  isLoading,
  isSlow,
  isConversationMode,
  isListening,
  isSpeaking,
  isAutoReadEnabled
}: ChatHeaderStatusInput) {
  if (isLoading) return isSlow ? "답변이 늦어지고 있어요" : "답변을 준비하고 있어요";
  if (isSpeaking) return "답변을 읽고 있어요";
  if (isConversationMode) return isListening ? "대화 모드로 듣는 중" : "대화 모드 대기 중";
  if (isListening) return "듣는 중이에요";
  if (isAutoReadEnabled) return "자동 읽기 켜짐 · 질문을 기다리고 있어요";
  return "질문을 기다리고 있어요";
}

/**
 * 답변 대기 말풍선 문구. 문구 자체는 느려진 순간 한 번만 바뀌고(화면 읽기 반복 낭독 방지),
 * 경과 초는 elapsedSeconds로 따로 돌려 시각적으로만 보여준다.
 */
export function getChatWaitingMessage(elapsedMs: number) {
  const elapsedSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  if (elapsedMs >= CHAT_SLOW_NOTICE_MS) {
    const limitSeconds = Math.round(CHAT_ANSWER_TIMEOUT_MS / 1000);
    return {
      slow: true,
      elapsedSeconds,
      text: `답변이 평소보다 늦어지고 있어요. 계속 기다리거나 취소하고 질문을 고칠 수 있어요. ${limitSeconds}초가 지나면 자동으로 멈춰요.`
    };
  }
  return { slow: false, elapsedSeconds, text: "다유가 답변을 준비하고 있어요" };
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export type StoredAutoRead = { autoRead: boolean; readAloud: boolean };

/**
 * 탭 안에서 사용자가 고른 자동 읽기 선택과, 그때의 전역 음성 읽어주기 설정.
 * 없거나 깨졌으면 null(전역 설정을 따름).
 */
export function readStoredAutoRead(storage: StorageLike | null | undefined): StoredAutoRead | null {
  try {
    const raw = storage?.getItem(CHAT_AUTO_READ_STORAGE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (
      value &&
      typeof value === "object" &&
      typeof (value as StoredAutoRead).autoRead === "boolean" &&
      typeof (value as StoredAutoRead).readAloud === "boolean"
    ) {
      return {
        autoRead: (value as StoredAutoRead).autoRead,
        readAloud: (value as StoredAutoRead).readAloud
      };
    }
  } catch {
    /* 저장소 차단·손상 시 전역 설정을 따른다. */
  }
  return null;
}

export function writeStoredAutoRead(
  storage: StorageLike | null | undefined,
  value: StoredAutoRead
) {
  try {
    storage?.setItem(CHAT_AUTO_READ_STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* 저장소 차단 시 현재 화면에서만 유지한다. */
  }
}

/**
 * 챗봇을 열 때의 자동 읽기 상태. 사용자가 이 탭에서 직접 고른 값이 있으면 그것을 쓰되,
 * 그 뒤 전역 음성 읽어주기 설정이 바뀌었으면 새 전역 설정을 따른다.
 */
export function resolveInitialAutoRead(stored: StoredAutoRead | null, readAloud: boolean) {
  if (!stored || stored.readAloud !== readAloud) return readAloud;
  return stored.autoRead;
}

export type ChatSpeechEngine = "server" | "browser" | null;

/**
 * 답변 읽기에 쓸 엔진. 서버 음성(TTS)이 준비되지 않았으면 브라우저 음성 합성으로 대신 읽어
 * 음성 읽어주기를 켠 사용자가 답변을 못 듣는 일이 없게 한다.
 */
export function chooseChatSpeechEngine(serverAvailable: boolean, browserAvailable: boolean) {
  if (serverAvailable) return "server" satisfies ChatSpeechEngine;
  if (browserAvailable) return "browser" satisfies ChatSpeechEngine;
  return null;
}

// 119·109는 "109번 버스", "119m"처럼 다른 뜻으로도 쓰여 단위가 붙으면 번호로 보지 않는다.
const PHONE_IN_TEXT =
  /((?<![\d-])(?:0\d{1,3}-\d{3,4}-\d{4}|1\d{3}-\d{4})(?![\d-])|(?<![\d,.-])(?:119|109)(?![\d번호대분개명원m]|[,.]\d))/u;

/** 글을 전화번호와 나머지로 나눈다. 전화번호 조각에는 걸 수 있는 번호(tel)가 붙는다. */
export function splitPhoneNumbers(text: string): { text: string; tel?: string }[] {
  return text
    .split(PHONE_IN_TEXT)
    .filter(Boolean)
    .map((part) =>
      /^[\d-]+$/u.test(part) && PHONE_IN_TEXT.test(part)
        ? { text: part, tel: part.replaceAll("-", "") }
        : { text: part }
    );
}
