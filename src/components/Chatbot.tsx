"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAccessibility } from "@/context/AccessibilityContext";
import { useAuth } from "@/context/AuthContext";
import { clearChatSession, readChatSession, writeChatSession } from "@/lib/chat/session";
import { useTextToSpeech } from "@/hooks/useTextToSpeech";
import type { TourismSharedCourse } from "@/lib/supabase/types";
import {
  AccessibilityStatusBadge,
  type AccessibilityBadgeStatus
} from "@/components/ui/AccessibilityStatusBadge";
import { HomePlaceImage } from "@/features/home/HomePlaceImage";
import { SymbolIcon, type SymbolIconName } from "@/components/ui/SymbolIcon";
import { Mascot } from "@/components/ui/Mascot";
import { haptic } from "@/lib/haptics";
import {
  buildInternalPlaceMapHref,
  buildRelatedCourseQuery,
  isCourseRecommendationRequest
} from "@/lib/chat/discoveryLinks";
import {
  formatChatAccessibilityText,
  formatChatEvidenceText,
  formatChatDisplayText,
  formatInformationDate,
  getPublicChatSourceLabel
} from "@/lib/chat/presentation";
import { getChatScrollTarget } from "@/lib/chat/scrollTarget";
import { requestChatAnswer, requestChatJson } from "@/lib/chat/client-request";
import { getAccessibilityNeedLabel } from "@/lib/chat/accessibilityEvidence";
import {
  CHAT_ANSWER_TIMEOUT_MS,
  chooseChatSpeechEngine,
  getChatHeaderStatus,
  getChatWaitingMessage,
  readStoredAutoRead,
  resolveInitialAutoRead,
  splitPhoneNumbers,
  writeStoredAutoRead
} from "@/components/chatbot-state";
import {
  Accessibility,
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Heart,
  LoaderCircle,
  LocateFixed,
  Navigation,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Phone,
  Route,
  RotateCcw,
  Star,
  Square,
  Volume2,
  VolumeX,
  X
} from "lucide-react";

import type { ChatFacility, ChatResponse, Message, PlaceRecommendation } from "@/lib/chat/types";

type ChatHistoryItem = {
  role: "assistant" | "user";
  content: string;
  placeTitles?: string[];
};

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0?: {
    transcript: string;
  };
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};

type SpeechRecognitionErrorEventLike = {
  error?: string;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  abort: () => void;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const INITIAL_RESPONSE: ChatResponse = {
  message:
    "누구와 어떤 하루를 보내고 싶은지 편하게 말해 주세요. 대전에서 갈 곳을 같이 골라 드릴게요.",
  chips: [
    "오늘 갈 만한 실내 추천해줘",
    "부모님과 편하게 다닐 하루 코스 짜줘",
    "지금 근처에 휠체어 충전기 있어?",
    "유모차로 갈만한 문화시설"
  ],
  confidence: "high",
  sources: []
};

/** 첫 화면 추천 질문 칩의 의미 아이콘. 목록에 없는 질문은 말풍선 아이콘을 쓴다. */
const INITIAL_CHIP_ICONS: Record<string, SymbolIconName> = {
  "오늘 갈 만한 실내 추천해줘": "bulb",
  "부모님과 편하게 다닐 하루 코스 짜줘": "chat",
  "지금 근처에 휠체어 충전기 있어?": "wheelchair",
  "유모차로 갈만한 문화시설": "baby"
};

const DAIYU_AVATAR_SRC = "/daiyu-avatar.png";
const DAIYU_PROFILE_SRC = "/daiyu-profile.png";
const MAX_HISTORY_ITEMS = 16;

interface Props {
  onClose: () => void;
  accessibilityNeeds?: string[];
}

export default function Chatbot(props: Props) {
  const { user, loading } = useAuth();
  if (loading) return <p role="status">대화를 준비하고 있어요.</p>;
  const owner = user?.id ?? "guest";
  return <ChatbotSession key={owner} {...props} owner={owner} />;
}

function ChatbotSession({ onClose, accessibilityNeeds = [], owner }: Props & { owner: string }) {
  const { readAloud } = useAccessibility();
  const [restored] = useState(() => {
    try {
      return readChatSession(window.sessionStorage, owner);
    } catch {
      return null;
    }
  });
  const [messages, setMessages] = useState<Message[]>(
    () => restored?.messages ?? [{ id: 1, role: "assistant", content: INITIAL_RESPONSE }]
  );
  const restoredLast = restored?.messages.at(-1);
  const interruptedQuestion = restoredLast?.role === "user" ? restoredLast.text : "";
  const [input, setInput] = useState(restored?.input || interruptedQuestion);
  const [isLoading, setIsLoading] = useState(false);
  /** 아직 완성되지 않은 답변. 도착한 글과 다유가 지금 하는 일을 보여준다. */
  const [draft, setDraft] = useState({ text: "", status: "" });
  const [isLocating, setIsLocating] = useState(false);
  const [isAutoTtsEnabled, setIsAutoTtsEnabled] = useState(() =>
    resolveInitialAutoRead(readStoredAutoRead(getSessionStorage()), readAloud)
  );
  // 챗봇이 열린 뒤 전역 음성 읽어주기 설정이 바뀌면(계정 설정 동기화 포함) 자동 읽기도 따라간다.
  const [syncedReadAloud, setSyncedReadAloud] = useState(readAloud);
  if (syncedReadAloud !== readAloud) {
    setSyncedReadAloud(readAloud);
    setIsAutoTtsEnabled(readAloud);
  }
  const [browserSpeechSupported, setBrowserSpeechSupported] = useState(false);
  const [loadingStartedAt, setLoadingStartedAt] = useState<number | null>(null);
  const [waitingNow, setWaitingNow] = useState(0);
  const [speakingMessageId, setSpeakingMessageId] = useState<number | null>(null);
  const [sttSupported, setSttSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isConversationMode, setIsConversationMode] = useState(false);
  const [voiceInputStatus, setVoiceInputStatus] = useState("");
  const [requestNotice, setRequestNotice] = useState(
    interruptedQuestion ? "이전 질문의 답변이 완료되지 않았어요. 다시 시도할 수 있어요." : ""
  );
  const [retryQuestion, setRetryQuestion] = useState(interruptedQuestion);
  const messageListRef = useRef<HTMLDivElement>(null);
  const scrollAnchorRef = useRef<HTMLDivElement>(null);
  const lastAutoSpokenMessageIdRef = useRef<number | null>(restoredLast?.id ?? null);
  const nextIdRef = useRef(Math.max(1, ...messages.map((message) => message.id)));
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const conversationModeRef = useRef(false);
  const conversationRestartTimerRef = useRef<number | null>(null);
  const isLoadingRef = useRef(false);
  // 위치는 이 대화창이 열려 있는 동안만 메모리에 두고 저장하지 않는다.
  const locationRef = useRef<{ lat: number; lng: number } | null>(null);
  const userScrolledRef = useRef(false);
  const voiceSessionIdRef = useRef(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const activeRequestRef = useRef<AbortController | null>(null);
  const pendingQuestionRef = useRef(interruptedQuestion);
  const pendingUserMessageIdRef = useRef<number | null>(
    restoredLast?.role === "user" ? restoredLast.id : null
  );
  const relatedRequestsRef = useRef(new Set<AbortController>());
  const speechRequestIdRef = useRef(0);
  const browserUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const {
    status: ttsStatus,
    isAvailable: serverTtsSupported,
    speak: speakWithTts,
    stop: stopTts,
    unlock: unlockServerTts
  } = useTextToSpeech();
  const speechEngine = chooseChatSpeechEngine(serverTtsSupported, browserSpeechSupported);
  const ttsSupported = speechEngine !== null;
  const unlockTts = useCallback(
    () => (speechEngine === "server" ? unlockServerTts() : Promise.resolve(speechEngine !== null)),
    [speechEngine, unlockServerTts]
  );

  useEffect(() => {
    try {
      writeChatSession(window.sessionStorage, owner, { messages, input });
    } catch {
      /* Disabled storage leaves live chat usable. */
    }
  }, [messages, input, owner]);

  function nextId() {
    nextIdRef.current += 1;
    return nextIdRef.current;
  }

  useEffect(() => {
    const relatedRequests = relatedRequestsRef.current;
    const timerId = window.setTimeout(() => {
      setSttSupported(Boolean(getSpeechRecognitionConstructor()));
      setBrowserSpeechSupported(
        typeof window.speechSynthesis !== "undefined" &&
          typeof window.SpeechSynthesisUtterance !== "undefined"
      );
    }, 0);

    return () => {
      window.clearTimeout(timerId);
      speechRequestIdRef.current += 1;
      if (browserUtteranceRef.current) {
        browserUtteranceRef.current = null;
        window.speechSynthesis?.cancel();
      }
      clearConversationRestartTimer();
      recognitionRef.current?.abort();
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
      for (const controller of relatedRequests) controller.abort();
      relatedRequests.clear();
    };
  }, []);

  useEffect(() => {
    conversationModeRef.current = isConversationMode;
  }, [isConversationMode]);

  useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  useEffect(() => {
    if (loadingStartedAt === null) return;
    const timerId = window.setInterval(() => setWaitingNow(Date.now()), 1000);
    return () => window.clearInterval(timerId);
  }, [loadingStartedAt]);

  const waitingMessage = getChatWaitingMessage(
    loadingStartedAt === null ? 0 : Math.max(0, waitingNow - loadingStartedAt)
  );

  useEffect(() => {
    const scrollTarget = getChatScrollTarget(messages, isLoading);
    const messageList = messageListRef.current;

    if (!messageList) return;

    if (scrollTarget.kind === "message" && scrollAnchorRef.current) {
      const anchorRect = scrollAnchorRef.current.getBoundingClientRect();
      const listRect = messageList.getBoundingClientRect();
      const anchorTopInList = anchorRect.top - listRect.top + messageList.scrollTop;

      messageList.scrollTo({
        top: Math.max(0, anchorTopInList - 12),
        behavior: "smooth"
      });
      return;
    }

    messageList.scrollTo({ top: messageList.scrollHeight, behavior: "smooth" });
  }, [messages, isLoading]);

  // 답변이 길어지는 동안 화면을 따라 내리되, 질문이 맨 위에 닿으면 멈춘다. 사용자가 직접 넘기면 따라가지 않는다.
  useEffect(() => {
    const messageList = messageListRef.current;
    const anchor = scrollAnchorRef.current;
    if (!draft.text || !messageList || !anchor || userScrolledRef.current) return;
    const anchorTop =
      anchor.getBoundingClientRect().top -
      messageList.getBoundingClientRect().top +
      messageList.scrollTop;
    messageList.scrollTo({ top: Math.max(0, anchorTop - 12) });
  }, [draft.text]);

  const latestUserMessageId = messages.findLast((message) => message.role === "user")?.id ?? null;

  const stopBrowserSpeech = useCallback(() => {
    if (!browserUtteranceRef.current) return;
    browserUtteranceRef.current = null;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* 브라우저 음성 합성이 없으면 정리할 것도 없다. */
    }
  }, []);

  const stopSpeech = useCallback(() => {
    speechRequestIdRef.current += 1;
    stopTts();
    stopBrowserSpeech();
    setSpeakingMessageId(null);
  }, [stopBrowserSpeech, stopTts]);

  const stopVoiceInput = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  const abortVoiceInput = useCallback(() => {
    voiceSessionIdRef.current += 1;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  const startSpeech = useCallback(
    (messageId: number, text: string, onDone?: () => void) => {
      if (!ttsSupported) return;

      const finish = () => {
        setSpeakingMessageId((current) => (current === messageId ? null : current));
        onDone?.();
      };

      stopTts();
      stopBrowserSpeech();
      setSpeakingMessageId(messageId);

      if (speechEngine === "browser") {
        // 서버 음성이 준비되지 않은 환경: 브라우저 음성 합성으로 대신 읽는다.
        try {
          const utterance = new window.SpeechSynthesisUtterance(
            text.replace(/\s*[~∼〜～]\s*/g, " 에서 ").trim()
          );
          utterance.lang = "ko-KR";
          utterance.rate = 1;
          const release = () => {
            if (browserUtteranceRef.current !== utterance) return;
            browserUtteranceRef.current = null;
            finish();
          };
          utterance.onend = release;
          utterance.onerror = release;
          browserUtteranceRef.current = utterance;
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(utterance);
        } catch {
          browserUtteranceRef.current = null;
          setVoiceInputStatus("이 브라우저에서 음성으로 읽지 못했어요.");
          finish();
        }
        return;
      }

      void speakWithTts({
        text,
        onEnd: finish,
        onError: (error) => {
          setVoiceInputStatus(error.message);
          finish();
        }
      });
    },
    [speakWithTts, speechEngine, stopBrowserSpeech, stopTts, ttsSupported]
  );

  useEffect(() => {
    const latestMessage = messages[messages.length - 1];

    if (
      !isAutoTtsEnabled ||
      isConversationMode ||
      !ttsSupported ||
      isLoading ||
      messages.length <= 1 ||
      latestMessage?.role !== "assistant" ||
      lastAutoSpokenMessageIdRef.current === latestMessage.id
    ) {
      return;
    }

    lastAutoSpokenMessageIdRef.current = latestMessage.id;
    startSpeech(latestMessage.id, latestMessage.content.message);
  }, [isAutoTtsEnabled, isConversationMode, isLoading, messages, startSpeech, ttsSupported]);

  async function speakMessage(messageId: number, text: string) {
    if (speakingMessageId === messageId) {
      stopSpeech();
      return;
    }

    stopSpeech();
    const speechRequestId = speechRequestIdRef.current;
    const unlocked = await unlockTts();
    if (speechRequestIdRef.current !== speechRequestId) return;
    if (!unlocked) {
      setVoiceInputStatus("브라우저에서 음성 재생이 차단되었어요. 다시 눌러주세요.");
      return;
    }

    startSpeech(messageId, text);
  }

  async function toggleAutoTts() {
    if (!ttsSupported || isConversationMode) return;

    if (isAutoTtsEnabled) {
      setIsAutoTtsEnabled(false);
      writeStoredAutoRead(getSessionStorage(), { autoRead: false, readAloud });
      stopSpeech();
      return;
    }

    stopSpeech();
    const speechRequestId = speechRequestIdRef.current;
    const unlocked = await unlockTts();
    if (speechRequestIdRef.current !== speechRequestId) return;
    if (!unlocked) {
      setVoiceInputStatus("브라우저에서 자동 읽기를 시작하지 못했어요. 다시 눌러주세요.");
      return;
    }

    setIsAutoTtsEnabled(true);
    writeStoredAutoRead(getSessionStorage(), { autoRead: true, readAloud });
    const latestAssistantMessage = messages.findLast(
      (message): message is Extract<Message, { role: "assistant" }> => message.role === "assistant"
    );

    if (latestAssistantMessage) {
      lastAutoSpokenMessageIdRef.current = latestAssistantMessage.id;
      startSpeech(latestAssistantMessage.id, latestAssistantMessage.content.message);
    }
  }

  function startVoiceInput({ autoSubmit = false }: { autoSubmit?: boolean } = {}) {
    if (isLoadingRef.current) return;

    clearConversationRestartTimer();

    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setVoiceInputStatus("이 브라우저는 음성 입력을 지원하지 않아요.");
      return;
    }

    stopSpeech();
    abortVoiceInput();

    const sessionId = voiceSessionIdRef.current + 1;
    voiceSessionIdRef.current = sessionId;
    const baseInput = !autoSubmit && input.trim() ? `${input.trimEnd()} ` : "";
    let latestTranscript = "";
    let finalTranscript = "";
    const recognition = new SpeechRecognition();
    recognition.lang = "ko-KR";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      setIsListening(true);
      setVoiceInputStatus(
        autoSubmit
          ? "대화 모드로 듣는 중이에요. 질문을 말해주세요."
          : "듣는 중이에요. 말하면 입력창에 바로 들어갑니다."
      );
    };
    recognition.onresult = (event) => {
      let currentFinalTranscript = "";
      let interimTranscript = "";

      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript || "";

        if (result.isFinal) {
          currentFinalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      latestTranscript = `${currentFinalTranscript}${interimTranscript}`.trim();
      if (currentFinalTranscript.trim()) {
        finalTranscript = currentFinalTranscript.trim();
      }
      setInput(`${baseInput}${latestTranscript}`.trimStart());
    };
    recognition.onerror = (event) => {
      if (voiceSessionIdRef.current !== sessionId) return;

      setIsListening(false);
      const message = getSpeechRecognitionErrorMessage(event.error);
      setVoiceInputStatus(message);

      if (
        autoSubmit &&
        conversationModeRef.current &&
        event.error !== "not-allowed" &&
        event.error !== "service-not-allowed" &&
        event.error !== "audio-capture"
      ) {
        scheduleConversationListening(1200);
      }
    };
    recognition.onend = () => {
      if (voiceSessionIdRef.current !== sessionId) return;

      recognitionRef.current = null;
      setIsListening(false);
      const voiceText = (finalTranscript || latestTranscript).trim();

      if (autoSubmit && conversationModeRef.current) {
        if (voiceText) {
          setVoiceInputStatus("질문을 보내는 중이에요.");
          void sendMessage(voiceText, { continueConversation: true });
          return;
        }

        setVoiceInputStatus("음성이 잘 들리지 않았어요. 다시 듣고 있어요.");
        scheduleConversationListening(900);
        return;
      }

      setVoiceInputStatus((current) => {
        if (current.startsWith("듣는 중")) return "음성 입력 완료. 확인 후 전송하세요.";
        return current;
      });
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceInputStatus("음성 입력을 시작하지 못했어요. 잠시 뒤 다시 눌러주세요.");
    }
  }

  function toggleVoiceInput() {
    if (isLoading) return;

    if (isListening) {
      stopVoiceInput();
      return;
    }

    startVoiceInput();
  }

  function toggleConversationMode() {
    if (!ttsSupported || !sttSupported) {
      setVoiceInputStatus("대화 모드는 음성 입력과 음성 읽어주기가 모두 준비되어야 쓸 수 있어요.");
      return;
    }

    const nextValue = !conversationModeRef.current;
    conversationModeRef.current = nextValue;
    setIsConversationMode(nextValue);

    if (!nextValue) {
      clearConversationRestartTimer();
      abortVoiceInput();
      stopSpeech();
      setVoiceInputStatus("대화 모드가 꺼졌어요.");
      return;
    }

    unlockTts();
    setIsAutoTtsEnabled(false);
    setInput("");
    setVoiceInputStatus("대화 모드가 켜졌어요. 질문을 말해주세요.");
    startVoiceInput({ autoSubmit: true });
  }

  function clearConversationRestartTimer() {
    if (conversationRestartTimerRef.current === null) return;

    window.clearTimeout(conversationRestartTimerRef.current);
    conversationRestartTimerRef.current = null;
  }

  function scheduleConversationListening(delay = 500) {
    clearConversationRestartTimer();

    if (!conversationModeRef.current) return;

    conversationRestartTimerRef.current = window.setTimeout(() => {
      conversationRestartTimerRef.current = null;
      if (!conversationModeRef.current || isLoadingRef.current) return;
      startVoiceInput({ autoSubmit: true });
    }, delay);
  }

  async function loadRelatedCourses(messageId: number, data: ChatResponse, question: string) {
    const contentIds = (data.places ?? []).flatMap((place) =>
      place.contentId ? [place.contentId] : []
    );
    // 코스를 물었을 때만 공개 코스를 붙인다. 모든 답변에 붙이면 대화 흐름이 끊긴다.
    if (!isCourseRecommendationRequest(question)) return;

    const controller = new AbortController();
    relatedRequestsRef.current.add(controller);
    try {
      const init = {
        signal: controller.signal,
        credentials: "same-origin",
        cache: "no-store"
      } as const;
      let payload = await requestChatJson<{ items?: TourismSharedCourse[] }>(
        buildRelatedCourseQuery(contentIds, 3, data.accessibilityNeeds ?? accessibilityNeeds),
        init,
        8_000
      );
      if (!payload.items?.length && contentIds.length) {
        payload = await requestChatJson<{ items?: TourismSharedCourse[] }>(
          buildRelatedCourseQuery([], 3, data.accessibilityNeeds ?? accessibilityNeeds),
          init,
          8_000
        );
      }
      if (controller.signal.aborted || !payload.items?.length) return;
      const courses = payload.items;
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId && message.role === "assistant"
            ? { ...message, content: { ...message.content, courses } }
            : message
        )
      );
    } catch {
      // 관련 코스를 받지 못해도 먼저 표시한 장소 답변은 유지한다.
    } finally {
      relatedRequestsRef.current.delete(controller);
    }
  }

  function cancelRequest() {
    const controller = activeRequestRef.current;
    if (!controller) return;
    activeRequestRef.current = null;
    controller.abort();
    speechRequestIdRef.current += 1;
    isLoadingRef.current = false;
    setIsLoading(false);
    setLoadingStartedAt(null);
    setInput((current) => current || pendingQuestionRef.current);
    setRetryQuestion(pendingQuestionRef.current);
    setRequestNotice("답변 요청을 취소했어요. 질문을 수정하거나 다시 시도할 수 있어요.");
    conversationModeRef.current = false;
    setIsConversationMode(false);
    clearConversationRestartTimer();
    abortVoiceInput();
    stopSpeech();
  }

  async function sendMessage(message: string, options: { continueConversation?: boolean } = {}) {
    const text = message.trim();
    if (!text || isLoadingRef.current) return;
    haptic("tap");
    const controller = new AbortController();
    activeRequestRef.current = controller;
    pendingQuestionRef.current = text;
    setRequestNotice("");
    setRetryQuestion("");
    const retryMessageId = pendingUserMessageIdRef.current;
    const history = buildChatHistory(messages.filter((entry) => entry.id !== retryMessageId));
    const userMessageId = retryMessageId ?? nextId();
    pendingUserMessageIdRef.current = userMessageId;
    const shouldReadTypedQuestion = readAloud && !options.continueConversation;
    const shouldUnlockTts =
      ttsSupported && (isAutoTtsEnabled || shouldReadTypedQuestion || options.continueConversation);

    abortVoiceInput();
    stopSpeech();
    const speechRequestId = speechRequestIdRef.current;
    const ttsUnlockPromise = shouldUnlockTts ? unlockTts() : Promise.resolve(true);
    setMessages((current) => [
      ...current.filter((entry) => entry.id !== retryMessageId),
      { id: userMessageId, role: "user", text }
    ]);
    setInput("");
    setDraft({ text: "", status: "" });
    userScrolledRef.current = false;
    isLoadingRef.current = true;
    setIsLoading(true);
    const startedAt = Date.now();
    setLoadingStartedAt(startedAt);
    setWaitingNow(startedAt);

    void (async () => {
      const ttsUnlocked = await ttsUnlockPromise;
      if (speechRequestIdRef.current !== speechRequestId || controller.signal.aborted) return;
      if (shouldUnlockTts && !ttsUnlocked) {
        setVoiceInputStatus(
          "브라우저에서 자동 읽기를 시작하지 못했어요. 답변의 읽기 버튼을 눌러주세요."
        );
      } else if (shouldReadTypedQuestion && ttsSupported) {
        startSpeech(userMessageId, text);
      }
    })().catch(() => {
      if (speechRequestIdRef.current === speechRequestId && !controller.signal.aborted) {
        setVoiceInputStatus("음성 재생을 준비하지 못했어요. 답변의 읽기 버튼을 눌러주세요.");
      }
    });

    try {
      const data = await requestChatAnswer(
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            accessibilityNeeds,
            history,
            ...(locationRef.current ? { location: locationRef.current } : {})
          }),
          signal: controller.signal
        },
        CHAT_ANSWER_TIMEOUT_MS,
        (event) => {
          if (activeRequestRef.current !== controller || controller.signal.aborted) return;
          if (event.type === "status") setDraft({ text: "", status: event.text });
          if (event.type === "text") setDraft((current) => ({ ...current, text: event.text }));
        }
      );
      if (activeRequestRef.current !== controller || controller.signal.aborted) return;
      pendingUserMessageIdRef.current = null;
      haptic("success");
      const assistantMessageId = nextId();
      setMessages((current) => [
        ...current,
        { id: assistantMessageId, role: "assistant", content: data }
      ]);
      void loadRelatedCourses(assistantMessageId, data, text);

      if (options.continueConversation && conversationModeRef.current) {
        startSpeech(assistantMessageId, data.message, () => {
          if (conversationModeRef.current) {
            scheduleConversationListening();
          }
        });
      }
    } catch (error) {
      if (activeRequestRef.current !== controller || controller.signal.aborted) return;
      const notice =
        error instanceof Error ? error.message : "답변을 받지 못했어요. 다시 시도해 주세요.";
      haptic("error");
      setRequestNotice(notice);
      setRetryQuestion(text);
      setInput((current) => current || text);
      conversationModeRef.current = false;
      setIsConversationMode(false);
      clearConversationRestartTimer();
      stopSpeech();
    } finally {
      if (activeRequestRef.current === controller) {
        speechRequestIdRef.current += 1;
        activeRequestRef.current = null;
        isLoadingRef.current = false;
        setIsLoading(false);
        setLoadingStartedAt(null);
      }
    }
  }

  function shareLocation() {
    if (isLocating || isLoadingRef.current) return;
    if (!navigator.geolocation) {
      setVoiceInputStatus(
        "이 브라우저에서는 위치를 쓸 수 없어요. 가까운 역이나 동네를 알려 주세요."
      );
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        locationRef.current = { lat: coords.latitude, lng: coords.longitude };
        void sendMessage("내 위치에서 찾아줘");
      },
      (error) => {
        setIsLocating(false);
        setVoiceInputStatus(
          error.code === error.PERMISSION_DENIED
            ? "위치 권한이 꺼져 있어요. 가까운 역이나 동네를 알려 주셔도 돼요."
            : "위치를 찾지 못했어요. 가까운 역이나 동네를 알려 주세요."
        );
      },
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 10_000 }
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  function closeChat() {
    stopChatActivity();
    onClose();
  }

  function stopChatActivity() {
    activeRequestRef.current?.abort();
    activeRequestRef.current = null;
    speechRequestIdRef.current += 1;
    for (const controller of relatedRequestsRef.current) controller.abort();
    relatedRequestsRef.current.clear();
    conversationModeRef.current = false;
    setIsConversationMode(false);
    clearConversationRestartTimer();
    abortVoiceInput();
    stopSpeech();
  }

  function startNewChat() {
    stopChatActivity();
    isLoadingRef.current = false;
    setIsLoading(false);
    setLoadingStartedAt(null);
    pendingUserMessageIdRef.current = null;
    pendingQuestionRef.current = "";
    setRetryQuestion("");
    setRequestNotice("이전 대화를 지웠어요. 새 질문을 입력해 주세요.");
    setVoiceInputStatus("");
    setInput("");
    const id = nextId();
    lastAutoSpokenMessageIdRef.current = id;
    setMessages([{ id, role: "assistant", content: INITIAL_RESPONSE }]);
    try {
      clearChatSession(window.sessionStorage);
    } catch {
      /* Storage may be disabled. */
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        closeChat();
      }}
      className="bg-canvas md:shadow-sheet fixed inset-0 m-0 h-[100dvh] max-h-none w-screen max-w-none grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] overflow-hidden p-0 backdrop:bg-black/45 open:grid md:inset-y-4 md:right-4 md:left-auto md:h-auto md:w-[min(440px,calc(100vw-2rem))] md:rounded-3xl"
      aria-label="다유 챗봇"
    >
      <div className="border-hairline-soft bg-elevated border-b pt-[env(safe-area-inset-top)]">
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-1.5 pr-1.5 pl-4">
          <div className="flex min-w-32 flex-1 items-center gap-2.5">
            <DaiyuAvatar size="sm" className="bg-accent-soft ring-0" />
            <div className="min-w-0">
              <strong className="text-ink text-subheading block leading-tight">다유</strong>
              <span className="text-steel text-caption flex min-w-0 items-center gap-1.5">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    isLoading ? "bg-gold-500 animate-pulse motion-reduce:animate-none" : "bg-accent"
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0 truncate">
                  {getChatHeaderStatus({
                    isLoading,
                    isSlow: waitingMessage.slow,
                    isConversationMode,
                    isListening,
                    isSpeaking: speakingMessageId !== null,
                    isAutoReadEnabled: isAutoTtsEnabled
                  })}
                </span>
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={startNewChat}
              className="pressable text-slate hover:bg-surface focus-visible:ring-ring text-label flex min-h-11 items-center gap-1 rounded-full px-3 font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
              aria-label="이전 대화를 지우고 새 대화 시작"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />새 대화
            </button>
            <button
              type="button"
              onClick={closeChat}
              className="pressable text-ink hover:bg-surface focus-visible:ring-ring grid size-11 shrink-0 place-items-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
              aria-label="채팅창 닫기"
            >
              <X className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </header>

        <details className="group/voice px-4">
          <summary className="text-slate text-label flex min-h-10 cursor-pointer list-none items-center gap-1.5 font-semibold select-none [&::-webkit-details-marker]:hidden">
            <Accessibility className="text-steel h-4 w-4" aria-hidden="true" />
            음성 설정
            <span className="text-stone text-caption ml-auto font-medium">
              대화 {isConversationMode ? "켜짐" : "꺼짐"} · 자동 읽기{" "}
              {isAutoTtsEnabled ? "켜짐" : "꺼짐"}
            </span>
            <ChevronDown
              className="text-stone h-4 w-4 shrink-0 transition-transform group-open/voice:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </summary>
          <div className="grid grid-cols-2 gap-2 pb-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                disabled={(!ttsSupported || !sttSupported) && !isConversationMode}
                onClick={toggleConversationMode}
                aria-pressed={isConversationMode}
                className={`pressable text-label min-h-12 w-full rounded-xl px-3 text-left font-semibold disabled:opacity-45 ${
                  isConversationMode
                    ? "bg-gold-50 text-gold-800 dark:text-gold-200"
                    : "bg-surface text-slate hover:bg-elevated-pressed"
                }`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    대화모드
                  </span>
                  <span>{isConversationMode ? "켜짐" : "꺼짐"}</span>
                </span>
              </button>
            </div>
            <button
              type="button"
              disabled={!ttsSupported || isConversationMode}
              onClick={toggleAutoTts}
              aria-pressed={isAutoTtsEnabled}
              aria-label={isAutoTtsEnabled ? "답변 자동 읽기 끄기" : "답변 자동 읽기 켜기"}
              className={`pressable text-label min-h-12 rounded-xl px-3 text-left font-semibold disabled:opacity-45 ${
                isAutoTtsEnabled
                  ? "bg-accent-soft text-accent-soft-foreground"
                  : "bg-surface text-slate hover:bg-elevated-pressed"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  {isAutoTtsEnabled ? (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  )}
                  자동 읽기
                </span>
                <span>{isAutoTtsEnabled ? "켜짐" : "꺼짐"}</span>
              </span>
            </button>
          </div>
          <p className="text-stone text-caption pb-3 font-normal">
            대화는 이 탭에 최근 40개까지 6시간 동안 임시 보관돼요. 새 대화를 누르면 지워져요.
          </p>
        </details>
      </div>

      <div
        ref={messageListRef}
        onWheel={() => (userScrolledRef.current = true)}
        onTouchMove={() => (userScrolledRef.current = true)}
        className="bg-canvas min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        aria-live="polite"
      >
        {messages.map((message) => {
          return message.role === "user" ? (
            <div
              key={message.id}
              ref={message.id === latestUserMessageId ? scrollAnchorRef : null}
              className="animate-rise flex justify-end pl-12"
            >
              <div className="bg-accent text-accent-foreground text-body max-w-full rounded-[1.25rem] rounded-br-md px-4 py-2.5 font-medium break-words whitespace-pre-wrap">
                {message.text}
              </div>
            </div>
          ) : (
            <div key={message.id} className="animate-rise">
              <AssistantMessage
                welcome={
                  messages.length === 1 && message.content.message === INITIAL_RESPONSE.message
                }
                messageId={message.id}
                response={message.content}
                disabled={isLoading || isConversationMode}
                isSpeaking={speakingMessageId === message.id}
                isPreparing={speakingMessageId === message.id && ttsStatus === "loading"}
                onChipClick={sendMessage}
                onSpeak={speakMessage}
                onStopSpeaking={stopSpeech}
                onShareLocation={message.id === messages.at(-1)?.id ? shareLocation : null}
                isLocating={isLocating}
                ttsSupported={ttsSupported}
              />
            </div>
          );
        })}
        {requestNotice && (
          <div className="bg-elevated animate-rise ml-11 rounded-[1.25rem] rounded-tl-md p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <p
              role="status"
              className="text-ink text-label flex items-start gap-2 font-medium break-keep"
            >
              <CircleAlert className="text-gold-600 mt-px h-4 w-4 shrink-0" aria-hidden="true" />
              {requestNotice}
            </p>
            <button
              type="button"
              onClick={() => void sendMessage(retryQuestion)}
              disabled={isLoading || !retryQuestion}
              className="pressable bg-surface text-ink hover:bg-elevated-pressed text-label mt-3 min-h-11 w-full rounded-xl px-4 font-semibold whitespace-nowrap disabled:opacity-40"
            >
              같은 질문 다시 시도
            </button>
          </div>
        )}
        {isLoading && draft.text ? (
          // 완성된 답변만 화면 읽기로 알린다. 만들어지는 중에는 조각마다 읽지 않게 한다.
          <div className="flex items-start gap-2" aria-live="off" aria-busy="true">
            <DaiyuAvatar />
            <div className="min-w-0 flex-1">
              <span className="text-steel text-caption mb-1 block font-semibold" aria-hidden="true">
                다유
              </span>
              <div className="bg-elevated text-ink text-body rounded-[1.25rem] rounded-tl-md px-4 py-3 font-medium break-keep whitespace-pre-line shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
                {draft.text}
                <span
                  className="bg-accent ml-0.5 inline-block h-[1em] w-0.5 animate-pulse align-[-0.15em] motion-reduce:animate-none"
                  aria-hidden="true"
                />
              </div>
              <button
                type="button"
                onClick={cancelRequest}
                className="pressable text-slate hover:bg-elevated text-label mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                답변 멈추기
              </button>
            </div>
          </div>
        ) : isLoading ? (
          <div className="animate-rise flex flex-wrap items-start gap-2">
            <DaiyuAvatar className="animate-float" />
            <div
              role="status"
              className="bg-elevated text-steel text-label flex min-h-11 max-w-[calc(100%-2.75rem)] items-center gap-2.5 rounded-[1.25rem] rounded-tl-md px-4 py-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]"
            >
              <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                <span className="bg-stone size-1.5 animate-bounce rounded-full motion-reduce:animate-none" />
                <span className="bg-stone size-1.5 animate-bounce rounded-full [animation-delay:150ms] motion-reduce:animate-none" />
                <span className="bg-stone size-1.5 animate-bounce rounded-full [animation-delay:300ms] motion-reduce:animate-none" />
              </span>
              <span className="break-keep">
                {waitingMessage.slow ? waitingMessage.text : draft.status || waitingMessage.text}
                {waitingMessage.slow ? (
                  <span className="text-steel" aria-hidden="true">
                    {" "}
                    ({waitingMessage.elapsedSeconds}초 경과)
                  </span>
                ) : null}
              </span>
            </div>
            <button
              type="button"
              onClick={cancelRequest}
              className={`pressable text-label ml-11 min-h-11 rounded-full px-4 font-semibold whitespace-nowrap ${
                waitingMessage.slow
                  ? "bg-ink text-background"
                  : "bg-elevated text-slate hover:bg-elevated-pressed"
              }`}
            >
              답변 요청 취소
            </button>
          </div>
        ) : null}
      </div>

      <p
        className={
          voiceInputStatus
            ? "text-steel border-hairline-soft bg-elevated text-caption border-t px-4 py-2 font-medium"
            : "sr-only"
        }
        aria-live="polite"
      >
        {voiceInputStatus}
      </p>
      {isConversationMode ? (
        <div
          role="region"
          aria-label="핸즈프리 다유 동행 모드"
          className="border-hairline-soft bg-accent-soft flex items-center justify-between gap-2 border-t px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-full text-white ${
                isListening ? "animate-pulse bg-red-600 motion-reduce:animate-none" : "bg-accent"
              }`}
              aria-hidden="true"
            >
              <Mic className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-accent-soft-foreground text-caption font-extrabold">
                핸즈프리 동행 모드 켜짐
              </p>
              <p className="text-slate text-caption truncate font-semibold">
                {isLoading
                  ? "다유가 답변을 준비하고 있어요"
                  : isListening
                    ? "말씀해 주세요, 바로 듣고 있어요"
                    : speakingMessageId !== null
                      ? "답변을 읽어드리고 있어요"
                      : "아래 버튼이나 음성으로 이어서 물어보세요"}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {!isListening && !isLoading ? (
              <button
                type="button"
                onClick={() => startVoiceInput({ autoSubmit: true })}
                className="pressable bg-accent text-accent-foreground hover:bg-accent-hover text-label min-h-11 rounded-xl px-3 font-bold"
              >
                지금 말하기
              </button>
            ) : null}
            <button
              type="button"
              onClick={toggleConversationMode}
              className="pressable bg-elevated text-ink hover:bg-elevated-pressed text-label min-h-11 rounded-xl px-3 font-semibold"
            >
              동행 종료
            </button>
          </div>
        </div>
      ) : null}

      <form
        className="border-hairline-soft bg-elevated flex flex-wrap items-center justify-end gap-2 border-t px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4"
        onSubmit={handleSubmit}
      >
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={500}
          placeholder={
            isConversationMode
              ? isLoading
                ? "답변을 준비하는 중이에요"
                : isListening
                  ? "대화 모드로 듣는 중이에요"
                  : "대화 모드가 켜져 있어요"
              : isListening
                ? "듣는 중이에요"
                : "다유에게 말해 보세요"
          }
          aria-label="질문 입력"
          disabled={isConversationMode}
          className="text-ink bg-surface focus:border-accent focus:bg-elevated placeholder:text-stone h-12 min-w-40 flex-1 rounded-full border border-transparent px-4 text-[16px] transition-colors focus:outline-none disabled:opacity-60"
        />
        <button
          type="button"
          disabled={isLoading || (!sttSupported && !isConversationMode)}
          onClick={isConversationMode ? toggleConversationMode : toggleVoiceInput}
          aria-pressed={isConversationMode || isListening}
          aria-label={
            isConversationMode
              ? "대화 모드 끄기"
              : isListening
                ? "음성 입력 중지"
                : "음성으로 질문 입력"
          }
          title={
            isConversationMode
              ? "대화 모드 끄기"
              : sttSupported
                ? isListening
                  ? "음성 입력 중지"
                  : "음성으로 질문 입력"
                : "이 브라우저는 음성 입력을 지원하지 않아요"
          }
          className={`pressable inline-flex h-12 w-12 min-w-12 shrink-0 items-center justify-center gap-1 rounded-full px-0 text-[length:min(0.875rem,14px)] font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:px-3 ${
            isConversationMode || isListening
              ? "bg-red-600 text-white hover:bg-red-700"
              : "bg-surface text-ink hover:bg-elevated-pressed"
          }`}
        >
          {isConversationMode || isListening ? (
            <MicOff className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Mic className="h-5 w-5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {isConversationMode ? "대화 종료" : isListening ? "듣기 중지" : "음성입력"}
          </span>
        </button>
        <button
          type="submit"
          disabled={isLoading || isConversationMode || !input.trim()}
          className="pressable bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed disabled:bg-surface disabled:text-mute grid h-12 w-12 shrink-0 place-items-center rounded-full"
          aria-label="전송"
        >
          <ArrowUp className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
        </button>
      </form>
    </dialog>
  );
}

function getSessionStorage() {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function getSpeechRecognitionConstructor() {
  if (typeof window === "undefined") return null;

  const speechWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

  return speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition || null;
}

function buildChatHistory(messages: Message[]): ChatHistoryItem[] {
  return messages.slice(-MAX_HISTORY_ITEMS).map((message): ChatHistoryItem => {
    if (message.role === "user") {
      return { role: "user", content: message.text };
    }

    const placeTitles = message.content.places
      ?.map((place) => place.title.trim())
      .filter(Boolean)
      .slice(0, 5);

    return {
      role: "assistant",
      content: message.content.message,
      ...(placeTitles?.length ? { placeTitles } : {})
    };
  });
}

function getSpeechRecognitionErrorMessage(error?: string) {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "마이크 권한이 필요해요. 브라우저 권한을 허용한 뒤 다시 눌러주세요.";
    case "no-speech":
      return "음성이 잘 들리지 않았어요. 마이크를 다시 눌러 말해 주세요.";
    case "audio-capture":
      return "마이크를 찾지 못했어요. 기기 입력 설정을 확인해 주세요.";
    case "network":
      return "음성 인식 연결이 불안정해요. 잠시 뒤 다시 시도해 주세요.";
    default:
      return "음성 입력을 다시 시도해 주세요.";
  }
}

function DaiyuAvatar({
  size = "md",
  variant = "profile",
  className = ""
}: {
  size?: "sm" | "md" | "lg";
  variant?: "profile" | "full";
  className?: string;
}) {
  const sizeClass =
    size === "lg"
      ? "h-14 w-14 rounded-2xl"
      : size === "sm"
        ? "h-10 w-10 rounded-full"
        : "h-9 w-9 rounded-full";
  const imageSize = size === "lg" ? 56 : 40;
  const imageSrc = variant === "full" ? DAIYU_AVATAR_SRC : DAIYU_PROFILE_SRC;

  return (
    <span
      className={`${sizeClass} bg-elevated ring-hairline-soft shrink-0 overflow-hidden ring-1 ${className}`}
      aria-hidden="true"
    >
      <Image
        src={imageSrc}
        alt=""
        width={imageSize}
        height={imageSize}
        className="h-full w-full object-contain p-0.5"
        draggable={false}
      />
    </span>
  );
}

function PlaceRecommendationList({ places }: { places: PlaceRecommendation[] }) {
  return (
    <section className="mt-3 mb-2.5" aria-label="추천 장소">
      {places.length > 1 ? (
        <h3 className="text-ink text-label mb-2 font-bold">
          추천 장소 <span className="text-accent tabular">{places.length}</span>
        </h3>
      ) : null}

      <div className="grid gap-2.5">
        {places.map((place, index) => {
          const title = formatChatDisplayText(place.title);
          const sourceLabel = getPublicChatSourceLabel(place.source);

          return (
            <article
              key={`${place.contentId || place.title}-${index}`}
              className="bg-surface overflow-hidden rounded-2xl"
            >
              <div className="p-3">
                <div className="flex gap-3">
                  <span className="bg-elevated relative block size-20 shrink-0 overflow-hidden rounded-xl">
                    <HomePlaceImage
                      src={place.image ?? null}
                      alt=""
                      compactFallback
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-ink text-subheading break-keep">{title}</h4>
                    {place.category || place.address ? (
                      <p className="text-steel text-caption mt-0.5 font-normal break-keep">
                        {[place.category, place.address?.replace(/^대전(?:광역시|시)?\s*/u, "")]
                          .filter((item): item is string => Boolean(item))
                          .map(formatChatDisplayText)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {place.accessibilityEvidence?.length ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5" aria-label="요청 조건">
                        {place.accessibilityEvidence.map((item) => (
                          <AccessibilityStatusBadge
                            key={item.need}
                            status={item.status as AccessibilityBadgeStatus}
                            label={item.label}
                            size="xs"
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={buildInternalPlaceMapHref(place)}
                    className="pressable bg-elevated text-accent-soft-foreground hover:bg-elevated-pressed text-label inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 font-semibold whitespace-nowrap"
                    aria-label={`${title} 다대유 지도에서 보기`}
                  >
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    지도에서 보기
                  </Link>
                  {place.latitude && place.longitude ? (
                    <a
                      href={buildKakaoDirectionsHref(title, place.latitude, place.longitude)}
                      target="_blank"
                      rel="noreferrer"
                      className="pressable bg-elevated text-ink hover:bg-elevated-pressed text-label inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 font-semibold whitespace-nowrap"
                      aria-label={`${title} 카카오맵 길찾기`}
                    >
                      <Navigation className="h-4 w-4" aria-hidden="true" />
                      길찾기
                    </a>
                  ) : null}
                </div>
              </div>

              <details className="group/place border-hairline border-t">
                <summary className="text-slate hover:bg-elevated-pressed focus-visible:ring-ring text-label flex min-h-11 cursor-pointer list-none items-center justify-between px-4 font-semibold select-none focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
                  운영시간·편의시설
                  <ChevronDown
                    className="text-stone h-4 w-4 shrink-0 transition-transform group-open/place:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </summary>
                <div className="grid gap-4 px-4 pt-1 pb-4">
                  <p className="text-slate text-label font-normal break-keep whitespace-pre-line">
                    {formatChatDisplayText(place.activity)}
                  </p>

                  {place.tel ? (
                    <p className="text-slate text-label font-normal">
                      <span className="text-ink font-bold">문의</span>{" "}
                      <PhoneLinkedText text={formatChatDisplayText(place.tel)} />
                    </p>
                  ) : null}

                  {place.tourDetails?.length ? (
                    <PlaceDetailSection title="방문 정보" items={place.tourDetails} tone="warm" />
                  ) : null}

                  <PlaceDetailSection
                    title="이동 편의 정보"
                    items={
                      place.accessibility.length
                        ? place.accessibility
                        : [
                            "아직 확인된 이동 편의 정보가 없어요. 출입구와 화장실은 미리 물어보세요."
                          ]
                    }
                    tone="brand"
                  />

                  {place.accessibilityEvidence?.length ? (
                    <div>
                      <h5 className="text-ink text-label font-bold">요청한 조건 확인</h5>
                      <ul className="mt-1.5 space-y-1.5">
                        {place.accessibilityEvidence.map((item) => (
                          <li
                            key={item.need}
                            className="bg-elevated text-label rounded-xl px-3 py-2.5"
                          >
                            <span className="text-ink font-semibold">{item.label}</span>
                            <span
                              className={`text-caption ml-2 inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-bold ${item.status === "confirmed" ? "bg-accent-soft text-accent-soft-foreground" : item.status === "restricted" ? "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200" : "bg-surface text-steel"}`}
                            >
                              {item.status === "confirmed" ? (
                                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : null}
                              {item.status === "confirmed"
                                ? "자료에서 확인"
                                : item.status === "restricted"
                                  ? "제한 안내"
                                  : "미확인"}
                            </span>
                            <p className="text-slate mt-1 font-normal break-words">
                              {item.evidence
                                ? formatChatEvidenceText(item.evidence)
                                : "해당 조건을 판단할 자료가 부족해요. 방문 전 문의해 주세요."}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <p className="text-stone text-caption font-normal">
                    정보 출처: {sourceLabel || "출처 정보 없음"}
                    <br />
                    자료 갱신일: {formatInformationDate(place.informationUpdatedAt)}
                    <br />
                    자료의 갱신일이며 현장 점검일은 아니에요.
                  </p>
                </div>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function buildKakaoDirectionsHref(name: string, lat: string | number, lng: string | number) {
  return `https://map.kakao.com/link/to/${encodeURIComponent(name)},${encodeURIComponent(lat)},${encodeURIComponent(lng)}`;
}

/** 글 속 전화번호를 바로 걸 수 있는 링크로 바꾼다. */
function PhoneLinkedText({ text }: { text: string }) {
  return splitPhoneNumbers(text).map((part, index) =>
    part.tel ? (
      <a
        key={index}
        href={`tel:${part.tel}`}
        className="text-accent-soft-foreground font-semibold whitespace-nowrap underline underline-offset-4"
      >
        {part.text}
      </a>
    ) : (
      part.text
    )
  );
}

const FACILITY_AVAILABILITY_LABELS: Record<ChatFacility["availability"], string> = {
  open: "운영시간 안",
  closed: "운영시간 아님",
  unknown: "운영 확인 필요"
};

function FacilityList({ facilities }: { facilities: ChatFacility[] }) {
  return (
    <ul className="mt-3 mb-2.5 grid gap-2" aria-label="가까운 시설">
      {facilities.map((facility) => (
        <li key={`${facility.name}-${facility.lat}`} className="bg-surface rounded-2xl p-3">
          <div className="flex items-start justify-between gap-2">
            <strong className="text-ink text-label font-bold break-keep">{facility.name}</strong>
            <span className="text-ink text-label tabular shrink-0 font-semibold">
              {facility.distanceText}
            </span>
          </div>
          <p className="text-steel text-caption mt-0.5 font-normal break-keep">
            <span
              className={
                facility.availability === "open"
                  ? "text-accent-soft-foreground font-semibold"
                  : "font-semibold"
              }
            >
              {FACILITY_AVAILABILITY_LABELS[facility.availability]}
            </span>
            {facility.hoursText ? ` · ${facility.hoursText}` : ""}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {facility.phone ? (
              <a
                href={`tel:${facility.phone.replace(/[^\d]/gu, "")}`}
                className="pressable bg-elevated text-ink hover:bg-elevated-pressed text-label inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 font-semibold whitespace-nowrap"
                aria-label={`${facility.name}에 전화하기`}
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                전화
              </a>
            ) : null}
            <a
              href={buildKakaoDirectionsHref(facility.name, facility.lat, facility.lng)}
              target="_blank"
              rel="noreferrer"
              className="pressable bg-elevated text-ink hover:bg-elevated-pressed text-label inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 font-semibold whitespace-nowrap"
              aria-label={`${facility.name} 카카오맵 길찾기`}
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              길찾기
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

function PlaceDetailSection({
  title,
  items,
  tone
}: {
  title: string;
  items: string[];
  tone: "brand" | "warm";
}) {
  return (
    <div>
      <h5 className="text-ink text-label font-bold">{title}</h5>
      <ul className="text-slate text-label mt-1 grid gap-1 font-normal">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span
              className={`mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full ${
                tone === "brand" ? "bg-brand-500" : "bg-amber-500"
              }`}
            />
            <span className="whitespace-pre-line">
              {tone === "brand" ? formatChatAccessibilityText(item) : formatChatDisplayText(item)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CourseRecommendationList({ courses }: { courses: TourismSharedCourse[] }) {
  return (
    <section className="mt-3 mb-2.5" aria-label="추천 공개 코스">
      <h3 className="text-ink text-label mb-2 font-bold">함께 둘러보기 좋은 코스</h3>

      <div className="grid gap-2.5">
        {courses.map((course) => {
          const image = course.places.find((place) => place.firstimage)?.firstimage ?? null;
          const placeTrail = course.places
            .slice(0, 3)
            .map((place) => place.title)
            .join(" · ");

          return (
            <article key={course.course_id} className="bg-surface overflow-hidden rounded-2xl">
              <Link
                href={`/course/${course.course_id}`}
                className="group pressable-row hover:bg-elevated-pressed focus-visible:ring-ring flex min-w-0 items-center gap-3 p-3 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
                aria-label={`${course.course_nm} 코스 자세히 보기`}
              >
                <span className="bg-elevated relative block size-16 shrink-0 overflow-hidden rounded-xl">
                  <HomePlaceImage
                    src={image}
                    fallbackSources={course.places.map((place) => place.firstimage)}
                    alt={course.course_nm}
                    compactFallback
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
                  />
                </span>

                <span className="flex min-w-0 flex-1 flex-col">
                  <strong className="text-ink text-label line-clamp-2 font-bold break-keep">
                    {course.course_nm}
                  </strong>
                  {placeTrail ? (
                    <span className="text-steel text-caption mt-0.5 line-clamp-1">
                      {placeTrail}
                    </span>
                  ) : null}
                  <span className="text-slate text-caption tabular mt-1 flex flex-wrap gap-x-2.5 gap-y-1 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Star className="fill-gold-400 text-gold-400 h-3 w-3" aria-hidden="true" />
                      {course.average_rating.toFixed(1)}
                      {course.review_count ? ` · 후기 ${course.review_count}` : ""}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3 w-3" aria-hidden="true" />
                      {course.like_count}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Route className="h-3 w-3" aria-hidden="true" />
                      {course.place_count || course.places.length}곳
                    </span>
                  </span>
                  <span className="sr-only">코스 자세히 보기</span>
                </span>
                <ArrowRight className="text-mute h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              {course.accessibilitySummary ? (
                <div className="border-hairline text-caption border-t px-3.5 py-3 font-normal">
                  <p className="text-ink font-semibold">
                    {course.accessibilitySummary.dataStatus === "unavailable" ? (
                      "접근성 자료 조회 실패로 조건을 확인하지 못했어요."
                    ) : course.accessibilitySummary.totalPlaceCount > 0 ? (
                      <>
                        전체 {course.accessibilitySummary.totalPlaceCount}곳 중 조건 확인{" "}
                        {course.accessibilitySummary.confirmedPlaceCount}곳{" · "}미확인{" "}
                        {course.accessibilitySummary.unknownPlaceCount}곳{" · "}제한 안내{" "}
                        {course.accessibilitySummary.restrictedPlaceCount}곳
                      </>
                    ) : (
                      "등록된 방문지 정보가 없어 접근성을 판단할 수 없어요."
                    )}
                  </p>
                  <p className="text-steel mt-1">
                    적용 조건:{" "}
                    {course.accessibilitySummary.needs.map(getAccessibilityNeedLabel).join(" · ")}
                  </p>
                  {course.accessibilitySummary.places.length > 0 && (
                    <details className="mt-2">
                      <summary className="text-accent-soft-foreground flex min-h-11 cursor-pointer items-center font-semibold">
                        장소별 확인 결과 보기
                      </summary>
                      <ul className="space-y-2 pb-2">
                        {course.accessibilitySummary.places.map((place, index) => (
                          <li
                            key={`${place.place_id}-${index}`}
                            className="bg-elevated rounded-xl p-2.5"
                          >
                            <strong className="text-ink">{place.title}</strong>
                            <span className="text-slate block">
                              {place.status === "confirmed"
                                ? "자료에서 조건 확인"
                                : place.status === "restricted"
                                  ? "제한 안내 있음"
                                  : "일부 조건 미확인"}
                            </span>
                            {place.matchedNeeds.length > 0 && (
                              <span className="text-slate block">
                                확인: {place.matchedNeeds.map(getAccessibilityNeedLabel).join(", ")}
                              </span>
                            )}
                            {place.unknownNeeds.length > 0 && (
                              <span className="text-steel block">
                                미확인:{" "}
                                {place.unknownNeeds.map(getAccessibilityNeedLabel).join(", ")}
                              </span>
                            )}
                            {place.restrictedNeeds.length > 0 && (
                              <span className="block text-amber-800">
                                제한 안내:{" "}
                                {place.restrictedNeeds.map(getAccessibilityNeedLabel).join(", ")}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <p className="text-steel mt-1">{course.accessibilitySummary.note}</p>
                </div>
              ) : (
                <p className="border-hairline text-steel text-caption border-t px-3.5 py-3 font-normal">
                  접근성 조건을 확인하지 않은 코스예요. 방문지와 장소 사이 이동 경로를 확인해
                  주세요.
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function AssistantMessage({
  welcome = false,
  messageId,
  response,
  disabled,
  isSpeaking,
  isPreparing,
  onChipClick,
  onSpeak,
  onStopSpeaking,
  onShareLocation,
  isLocating,
  ttsSupported
}: {
  welcome?: boolean;
  messageId: number;
  response: ChatResponse;
  disabled: boolean;
  isSpeaking: boolean;
  isPreparing: boolean;
  onChipClick: (message: string) => Promise<void>;
  onSpeak: (messageId: number, text: string) => void;
  onStopSpeaking: () => void;
  onShareLocation: (() => void) | null;
  isLocating: boolean;
  ttsSupported: boolean;
}) {
  const speakButton = (
    <button
      type="button"
      disabled={!ttsSupported}
      onClick={() => {
        if (isSpeaking) {
          onStopSpeaking();
          return;
        }
        onSpeak(messageId, response.message);
      }}
      className={`focus-visible:ring-ring text-label -ml-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2.5 font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
        isSpeaking || isPreparing
          ? "text-accent-soft-foreground bg-accent-soft"
          : "text-steel hover:text-ink hover:bg-surface"
      }`}
      aria-label={isPreparing ? "음성 생성 취소" : isSpeaking ? "답변 음성 중지" : "답변 음성 재생"}
      title={
        isPreparing
          ? "음성 준비 중 · 누르면 취소"
          : isSpeaking
            ? "음성 재생 중지"
            : "답변 음성 재생"
      }
    >
      {isPreparing ? (
        <LoaderCircle
          className="h-4 w-4 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : isSpeaking ? (
        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{isPreparing ? "준비 중 · 취소" : isSpeaking ? "읽기 중지" : "답변 읽기"}</span>
    </button>
  );

  if (welcome) {
    return (
      <div className="flex flex-col items-center px-2 pt-4 pb-2 text-center">
        <Mascot size={104} float />
        <h2 className="text-ink text-title mt-3 break-keep">다유에게 물어보세요</h2>
        <p
          data-speakable
          className="text-steel text-body mt-1 max-w-[30ch] font-medium break-keep whitespace-pre-line"
        >
          {formatChatDisplayText(response.message)}
        </p>
        <div className="mt-1">{speakButton}</div>
        {!ttsSupported ? (
          <span className="text-stone text-caption block">
            현재 음성 읽어주기를 사용할 수 없어요.
          </span>
        ) : null}
        {response.chips.length > 0 ? (
          <div role="group" aria-label="다음 질문" className="mt-4 grid w-full gap-2 text-left">
            {response.chips.map((chip) => (
              <button
                type="button"
                key={chip}
                disabled={disabled}
                onClick={() => void onChipClick(chip)}
                className="pressable bg-elevated text-ink hover:bg-elevated-pressed focus-visible:ring-ring text-body flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-left font-semibold shadow-[0_1px_2px_rgb(0_0_0/0.04)] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
              >
                <SymbolIcon name={INITIAL_CHIP_ICONS[chip] ?? "chat"} size={28} />
                <span className="min-w-0 flex-1 break-keep">{chip}</span>
                <ChevronRight className="text-mute h-5 w-5 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2">
      <DaiyuAvatar />
      <div className="min-w-0 flex-1">
        <span className="text-steel text-caption mb-1 block font-semibold" aria-hidden="true">
          다유
        </span>
        <div className="bg-elevated text-ink rounded-[1.25rem] rounded-tl-md px-4 pt-3 pb-1 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <p
            data-speakable
            className="text-ink text-body font-medium break-keep whitespace-pre-line"
          >
            <PhoneLinkedText text={formatChatDisplayText(response.message)} />
          </p>
          {response.needsLocation && onShareLocation ? (
            <button
              type="button"
              disabled={disabled || isLocating}
              onClick={onShareLocation}
              className="pressable bg-accent text-accent-foreground hover:bg-accent-hover text-label mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-4 font-semibold disabled:opacity-60"
            >
              {isLocating ? (
                <LoaderCircle
                  className="h-4 w-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
              )}
              {isLocating ? "위치를 확인하고 있어요" : "내 위치로 찾기"}
            </button>
          ) : null}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2">
            {speakButton}
            {isPreparing && (
              <p role="status" className="text-steel text-caption">
                음성을 준비하고 있어요. 긴 답변은 시간이 더 걸릴 수 있어요.
              </p>
            )}
            {!ttsSupported ? (
              <span className="text-stone text-caption block">
                현재 음성 읽어주기를 사용할 수 없어요.
              </span>
            ) : null}
          </div>

          {response.facilities?.length ? <FacilityList facilities={response.facilities} /> : null}

          {response.places?.length ? <PlaceRecommendationList places={response.places} /> : null}

          {response.courses?.length ? (
            <CourseRecommendationList courses={response.courses} />
          ) : null}
        </div>

        {response.chips.length > 0 ? (
          <div
            role="group"
            aria-label="다음 질문"
            className="scroll-row mt-2 -mr-4 -ml-15 scroll-pl-15 gap-2 pr-4 pb-0.5 pl-15"
          >
            {response.chips.map((chip) => (
              <button
                type="button"
                key={chip}
                disabled={disabled}
                onClick={() => void onChipClick(chip)}
                className="pressable bg-elevated text-ink hover:bg-elevated-pressed focus-visible:ring-ring text-label ring-hairline-soft min-h-11 rounded-full px-4 font-semibold whitespace-nowrap shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
