"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAccessibility } from "@/context/AccessibilityContext";
import { useAuth } from "@/context/AuthContext";
import { clearChatSession, readChatSession, writeChatSession } from "@/lib/chat/session";
import { useTextToSpeech } from "@/hooks/useTextToSpeech";
import type { TourismSharedCourse } from "@/lib/supabase/types";
import { HomePlaceImage } from "@/features/home/HomePlaceImage";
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
import { requestChatJson } from "@/lib/chat/client-request";
import { getAccessibilityNeedLabel } from "@/lib/chat/accessibilityEvidence";
import {
  CHAT_ANSWER_TIMEOUT_MS,
  chooseChatSpeechEngine,
  getChatHeaderStatus,
  getChatWaitingMessage,
  readStoredAutoRead,
  resolveInitialAutoRead,
  writeStoredAutoRead
} from "@/components/chatbot-state";
import {
  Accessibility,
  ArrowRight,
  Heart,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Route,
  RotateCcw,
  Send,
  Star,
  Square,
  Volume2,
  VolumeX,
  X
} from "lucide-react";

import type { ChatResponse, PlaceRecommendation, Message } from "@/lib/chat/types";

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
  message: "어디로 가고 싶으세요? 필요한 조건까지 함께 찾아볼게요.",
  chips: [
    "다대유는 어떤 사이트야?",
    "어떻게 질문하면 돼?",
    "대전어린이회관 휠체어 가능해?",
    "유모차로 갈만한 문화시설"
  ],
  confidence: "high",
  sources: []
};

const DAIYU_AVATAR_SRC = "/daiyu-avatar.png";
const DAIYU_PROFILE_SRC = "/daiyu-profile.png";
const MAX_HISTORY_ITEMS = 10;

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

  const scrollTarget = getChatScrollTarget(messages, isLoading);
  const scrollTargetMessageId = scrollTarget.kind === "message" ? scrollTarget.messageId : null;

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
    const courseRequested = isCourseRecommendationRequest(question);
    if (!contentIds.length && !courseRequested) return;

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
      if (!payload.items?.length && courseRequested && contentIds.length) {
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
    setInput(pendingQuestionRef.current);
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
      const data = await requestChatJson<ChatResponse>(
        "/api/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text, accessibilityNeeds, history }),
          signal: controller.signal
        },
        CHAT_ANSWER_TIMEOUT_MS
      );
      if (activeRequestRef.current !== controller || controller.signal.aborted) return;
      pendingUserMessageIdRef.current = null;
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
      setRequestNotice(notice);
      setRetryQuestion(text);
      setInput(text);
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
      className="backdrop:bg-ink/45 md:border-hairline bg-background fixed inset-0 m-0 h-[100dvh] max-h-none w-screen max-w-none grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] overflow-hidden p-0 shadow-2xl open:grid md:inset-y-4 md:right-4 md:left-auto md:h-auto md:w-[min(440px,calc(100vw-2rem))] md:rounded-2xl md:border"
      aria-label="다유 챗봇"
    >
      <div className="border-hairline bg-background border-b pt-[env(safe-area-inset-top)]">
        <header className="flex min-h-16 items-center justify-between gap-3 py-2 pr-2 pl-4">
          <div className="flex min-w-0 items-center gap-3">
            <DaiyuAvatar variant="full" />
            <div className="min-w-0">
              <strong className="text-ink block text-base leading-tight font-semibold">다유</strong>
              <span className="text-steel mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] leading-5">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    isLoading ? "bg-gold-500 animate-pulse motion-reduce:animate-none" : "bg-accent"
                  }`}
                  aria-hidden="true"
                />
                {getChatHeaderStatus({
                  isLoading,
                  isSlow: waitingMessage.slow,
                  isConversationMode,
                  isListening,
                  isSpeaking: speakingMessageId !== null,
                  isAutoReadEnabled: isAutoTtsEnabled
                })}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={startNewChat}
              className="text-steel hover:text-ink hover:bg-surface focus-visible:ring-accent/40 flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none"
              aria-label="이전 대화를 지우고 새 대화 시작"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />새 대화
            </button>
            <button
              type="button"
              onClick={closeChat}
              className="text-ink hover:bg-surface focus-visible:ring-accent/40 grid size-11 shrink-0 place-items-center rounded-xl transition-colors focus-visible:ring-2 focus-visible:outline-none"
              aria-label="채팅창 닫기"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <details className="border-hairline border-t px-4">
          <summary className="text-ink flex min-h-11 cursor-pointer items-center gap-2 text-[13px] font-semibold select-none">
            <Accessibility className="text-steel h-4 w-4" aria-hidden="true" />
            음성 부가 설정
            <span className="text-steel ml-auto text-xs font-normal">
              대화 {isConversationMode ? "켜짐" : "꺼짐"} · 자동 읽기{" "}
              {isAutoTtsEnabled ? "켜짐" : "꺼짐"}
            </span>
          </summary>
          <div className="grid gap-2 pb-3 sm:grid-cols-2">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                disabled={(!ttsSupported || !sttSupported) && !isConversationMode}
                onClick={toggleConversationMode}
                aria-pressed={isConversationMode}
                className={`min-h-11 w-full rounded-xl border px-3 text-left text-sm font-medium transition-colors disabled:opacity-45 ${
                  isConversationMode
                    ? "border-gold-500 bg-gold-50 text-gold-900"
                    : "border-hairline text-slate bg-background hover:bg-surface"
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
              className={`min-h-11 rounded-xl border px-3 text-left text-sm font-medium transition-colors disabled:opacity-45 ${
                isAutoTtsEnabled
                  ? "border-accent bg-accent-soft text-accent-soft-foreground"
                  : "border-hairline text-slate bg-background hover:bg-surface"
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
          <p className="text-steel pb-3 text-xs leading-relaxed">
            대화는 이 탭에 최근 40개까지 6시간 동안 임시 보관돼요. 새 대화를 누르면 지워져요.
          </p>
        </details>
      </div>

      <div
        ref={messageListRef}
        className="bg-surface-soft min-h-0 space-y-5 overflow-y-auto px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5"
        aria-live="polite"
      >
        {messages.map((message) => {
          return message.role === "user" ? (
            <div
              key={message.id}
              ref={message.id === scrollTargetMessageId ? scrollAnchorRef : null}
              className="flex justify-end"
            >
              <div className="bg-accent text-accent-foreground max-w-[80%] rounded-2xl rounded-br-md px-4 py-2.5 text-[15px] leading-relaxed font-medium break-words whitespace-pre-wrap">
                {message.text}
              </div>
            </div>
          ) : (
            <div key={message.id}>
              <AssistantMessage
                messageId={message.id}
                response={message.content}
                disabled={isLoading || isConversationMode}
                isSpeaking={speakingMessageId === message.id}
                isPreparing={speakingMessageId === message.id && ttsStatus === "loading"}
                onChipClick={sendMessage}
                onSpeak={speakMessage}
                onStopSpeaking={stopSpeech}
                ttsSupported={ttsSupported}
              />
            </div>
          );
        })}
        {requestNotice && (
          <div className="border-hairline bg-background rounded-2xl border p-4">
            <p role="status" className="text-ink text-sm leading-relaxed break-keep">
              {requestNotice}
            </p>
            <button
              type="button"
              onClick={() => void sendMessage(retryQuestion)}
              disabled={isLoading || !retryQuestion}
              className="border-hairline text-ink bg-background hover:bg-surface mt-3 min-h-11 rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-40"
            >
              같은 질문 다시 시도
            </button>
          </div>
        )}
        {isLoading ? (
          <div className="flex flex-wrap items-start gap-2.5">
            <DaiyuAvatar />
            <div
              role="status"
              className="border-hairline bg-background text-steel flex min-h-11 max-w-[calc(100%-3rem)] items-center gap-2.5 rounded-2xl rounded-tl-md border px-4 py-2.5 text-sm"
            >
              <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                <span className="bg-stone size-1.5 animate-bounce rounded-full motion-reduce:animate-none" />
                <span className="bg-stone size-1.5 animate-bounce rounded-full [animation-delay:150ms] motion-reduce:animate-none" />
                <span className="bg-stone size-1.5 animate-bounce rounded-full [animation-delay:300ms] motion-reduce:animate-none" />
              </span>
              <span className="break-keep">
                {waitingMessage.text}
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
              className={`bg-background hover:bg-surface ml-[3.375rem] min-h-11 rounded-xl border px-3 text-[13px] font-medium whitespace-nowrap transition-colors ${
                waitingMessage.slow
                  ? "border-ink text-ink font-semibold"
                  : "border-hairline text-steel"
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
            ? "text-steel border-hairline bg-background border-t px-4 py-2 text-xs leading-relaxed"
            : "sr-only"
        }
        aria-live="polite"
      >
        {voiceInputStatus}
      </p>
      <form
        className="border-hairline bg-background flex items-center gap-2 border-t px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-4"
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
                ? "답변을 준비하는 중이에요..."
                : isListening
                  ? "대화 모드로 듣는 중이에요..."
                  : "대화 모드가 켜져 있어요"
              : isListening
                ? "듣는 중이에요..."
                : "메시지를 입력하세요..."
          }
          aria-label="질문 입력"
          disabled={isLoading || isConversationMode}
          className="text-ink bg-surface focus:border-accent focus:bg-background placeholder:text-steel h-12 min-w-0 flex-1 rounded-full border border-transparent px-4 text-[16px] transition-colors focus:outline-none disabled:opacity-60"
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
          className={`inline-flex h-12 w-12 min-w-12 shrink-0 items-center justify-center gap-1.5 rounded-full border px-0 text-[13px] font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40 min-[390px]:w-auto min-[390px]:min-w-[92px] min-[390px]:px-3.5 ${
            isConversationMode || isListening
              ? "border-red-600 bg-red-600 text-white hover:bg-red-700"
              : "border-hairline text-ink bg-background hover:bg-surface"
          }`}
        >
          {isConversationMode || isListening ? (
            <MicOff className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Mic className="h-5 w-5" aria-hidden="true" />
          )}
          <span className="hidden min-[390px]:inline">
            {isConversationMode ? "대화 종료" : isListening ? "듣기 중지" : "음성입력"}
          </span>
        </button>
        <button
          type="submit"
          disabled={isLoading || isConversationMode || !input.trim()}
          className="bg-accent text-accent-foreground hover:bg-accent-hover active:bg-accent-pressed grid h-12 w-12 shrink-0 place-items-center rounded-full transition-[background-color,transform] active:scale-95 disabled:opacity-40 disabled:active:scale-100 motion-reduce:transform-none"
          aria-label="전송"
        >
          <Send className="h-5 w-5" aria-hidden="true" />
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
  size?: "md" | "lg";
  variant?: "profile" | "full";
  className?: string;
}) {
  const sizeClass = size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11 rounded-full";
  const imageSize = size === "lg" ? 56 : 44;
  const imageSrc = variant === "full" ? DAIYU_AVATAR_SRC : DAIYU_PROFILE_SRC;

  return (
    <span
      className={`${sizeClass} ring-hairline shrink-0 overflow-hidden bg-white ring-1 ${className}`}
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
    <section className="border-hairline mt-5 border-t pt-5" aria-label="추천 장소">
      {places.length > 1 ? (
        <div className="mb-3">
          <h3 className="text-ink text-[15px] font-semibold">추천 장소</h3>
          <p className="text-steel mt-1 text-[12px] leading-relaxed font-semibold">
            방문 목적과 이동 편의 정보를 함께 비교해 보세요.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4">
        {places.map((place, index) => {
          const placeKey = `${place.source || place.title}-${index}`;
          const sourceLabel = getPublicChatSourceLabel(place.source);
          const confirmedNeeds = (place.accessibilityEvidence ?? []).filter(
            (item) => item.status === "confirmed"
          );

          return (
            <article
              key={placeKey}
              className="border-hairline bg-surface-soft overflow-hidden rounded-2xl border"
            >
              <div className="border-hairline bg-background border-b px-4 py-4 sm:px-5">
                <h4 className="text-ink text-[17px] leading-snug font-semibold">
                  {formatChatDisplayText(place.title)}
                </h4>

                {place.address || place.tel ? (
                  <dl className="text-steel mt-3 grid gap-1.5 text-[12px] leading-relaxed">
                    {place.address ? (
                      <div className="grid grid-cols-[2.5rem_1fr] gap-2">
                        <dt className="text-ink font-semibold">주소</dt>
                        <dd>{formatChatDisplayText(place.address)}</dd>
                      </div>
                    ) : null}
                    {place.tel ? (
                      <div className="grid grid-cols-[2.5rem_1fr] gap-2">
                        <dt className="text-ink font-semibold">문의</dt>
                        <dd>{formatChatDisplayText(place.tel)}</dd>
                      </div>
                    ) : null}
                  </dl>
                ) : null}

                {place.address || place.latitude || place.contentId ? (
                  <Link
                    href={buildInternalPlaceMapHref(place)}
                    className="border-brand-200 text-brand-800 hover:border-brand-400 hover:bg-brand-50 bg-background mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-semibold transition-colors"
                    aria-label={`${formatChatDisplayText(place.title)} 다대유 지도에서 보기`}
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    다대유 지도에서 보기
                  </Link>
                ) : null}
              </div>

              <div className="grid gap-5 px-4 py-4 sm:px-5">
                <div>
                  <h5 className="text-ink text-[13px] font-semibold">추천 이유</h5>
                  <p className="text-slate mt-1.5 text-[13px] leading-6">
                    {confirmedNeeds.length
                      ? `질문과 관련된 장소 중 ${confirmedNeeds.map((item) => item.label).join(", ")} 정보가 자료에서 확인돼요.`
                      : "질문과 관련된 장소로 찾았어요. 필요한 접근성 조건은 아래 정보와 안내처를 통해 확인해 주세요."}
                  </p>
                </div>
                <div>
                  <h5 className="text-ink text-[13px] font-semibold">이곳에서 할 수 있는 것</h5>
                  <p className="text-slate mt-1.5 text-[13px] leading-6 font-semibold whitespace-pre-line">
                    {formatChatDisplayText(place.activity)}
                  </p>
                </div>

                {place.tourDetails?.length ? (
                  <PlaceDetailSection title="방문 정보" items={place.tourDetails} tone="warm" />
                ) : null}

                <PlaceDetailSection
                  title="이동 편의 정보"
                  items={
                    place.accessibility.length
                      ? place.accessibility
                      : [
                          "공개된 이동 편의 정보가 충분하지 않아요. 방문 전 안내처에서 출입구와 이동 동선을 확인해 주세요."
                        ]
                  }
                  tone="brand"
                />

                {place.accessibilityEvidence?.length ? (
                  <div>
                    <h5 className="text-ink text-[13px] font-semibold">요청한 조건 확인</h5>
                    <ul className="mt-2 space-y-2">
                      {place.accessibilityEvidence.map((item) => (
                        <li
                          key={item.need}
                          className="border-hairline bg-background rounded-xl border p-3 text-xs leading-relaxed"
                        >
                          <span className="text-ink font-semibold">{item.label}</span>
                          <span
                            className={`ml-2 font-semibold ${item.status === "confirmed" ? "text-brand-800" : item.status === "restricted" ? "text-amber-800" : "text-steel"}`}
                          >
                            {item.status === "confirmed"
                              ? "자료에서 확인"
                              : item.status === "restricted"
                                ? "제한 안내"
                                : "미확인"}
                          </span>
                          <p className="text-slate mt-1 break-words">
                            {item.evidence
                              ? formatChatEvidenceText(item.evidence)
                              : "해당 조건을 판단할 자료가 부족해요. 방문 전 문의해 주세요."}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="border-hairline bg-background rounded-xl border px-3.5 py-3">
                  <h5 className="text-ink text-[12px] font-semibold">방문 전에</h5>
                  <ul className="text-steel mt-2 grid gap-1.5 text-[12px] leading-relaxed">
                    {getPlaceCheckItems(place).map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className="bg-stone mt-2 h-1 w-1 shrink-0 rounded-full" />
                        <span>{formatChatDisplayText(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="text-steel border-hairline border-t pt-3 text-xs leading-relaxed">
                  정보 출처: {sourceLabel || "출처 정보 없음"}
                  <br />
                  자료 갱신일: {formatInformationDate(place.informationUpdatedAt)}
                  <br />
                  자료의 갱신일이며 현장 점검일은 아니에요.
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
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
      <h5 className="text-ink text-[13px] font-semibold">{title}</h5>
      <ul className="text-slate mt-2 grid gap-2 text-[13px] leading-6">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span
              className={`mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full ${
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

function getPlaceCheckItems(place: PlaceRecommendation) {
  return [
    "운영시간과 편의시설은 현장 상황에 따라 달라질 수 있어요.",
    place.tel
      ? `출발 전 ${formatChatDisplayText(place.tel)}로 이용 가능 여부를 확인해 주세요.`
      : "출발 전 공식 홈페이지나 안내처에서 이용 가능 여부를 확인해 주세요."
  ];
}

function CourseRecommendationList({ courses }: { courses: TourismSharedCourse[] }) {
  return (
    <section className="border-hairline mt-5 border-t pt-5" aria-label="추천 공개 코스">
      <div className="mb-3">
        <h3 className="text-ink text-[15px] font-semibold">함께 둘러보기 좋은 코스</h3>
        <p className="text-steel mt-1 text-[12px] leading-relaxed font-semibold">
          다대유에 공개된 코스예요. 조건별 확인 결과를 함께 살펴보세요.
        </p>
      </div>

      <div className="grid gap-3">
        {courses.map((course) => {
          const image = course.places.find((place) => place.firstimage)?.firstimage ?? null;
          const placeTrail = course.places
            .slice(0, 3)
            .map((place) => place.title)
            .join(" · ");

          return (
            <article
              key={course.course_id}
              className="border-hairline bg-background overflow-hidden rounded-2xl border"
            >
              <Link
                href={`/course/${course.course_id}`}
                className="group hover:bg-surface focus-visible:outline-brand-600 grid min-h-28 grid-cols-[7rem_minmax(0,1fr)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                aria-label={`${course.course_nm} 코스 자세히 보기`}
              >
                <span className="bg-surface relative block min-h-28 overflow-hidden">
                  <HomePlaceImage
                    src={image}
                    fallbackSources={course.places.map((place) => place.firstimage)}
                    alt={course.course_nm}
                    compactFallback
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
                  />
                </span>

                <span className="flex min-w-0 flex-col p-3.5">
                  <strong className="text-ink line-clamp-2 text-[14px] leading-snug font-semibold">
                    {course.course_nm}
                  </strong>
                  {placeTrail ? (
                    <span className="text-steel mt-1.5 line-clamp-2 text-[11px] leading-relaxed font-semibold">
                      {placeTrail}
                    </span>
                  ) : null}
                  <span className="text-steel mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-amber-800">
                      <Star className="h-3 w-3" aria-hidden="true" />
                      {course.average_rating.toFixed(1)}
                      {course.review_count ? ` · 후기 ${course.review_count}` : ""}
                    </span>
                    <span className="bg-brand-50 text-brand-800 inline-flex items-center gap-1 rounded-full px-2 py-1">
                      <Heart className="h-3 w-3" aria-hidden="true" />
                      {course.like_count}
                    </span>
                    <span className="bg-surface inline-flex items-center gap-1 rounded-full px-2 py-1">
                      <Route className="h-3 w-3" aria-hidden="true" />
                      {course.place_count || course.places.length}곳
                    </span>
                  </span>
                  <span className="text-brand-800 mt-auto inline-flex items-center justify-end gap-1 pt-2 text-[12px] font-semibold">
                    코스 자세히 보기
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </span>
              </Link>
              {course.accessibilitySummary ? (
                <div className="border-hairline border-t px-3.5 py-3 text-xs leading-relaxed">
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
                      <summary className="text-brand-800 flex min-h-11 cursor-pointer items-center font-semibold">
                        장소별 확인 결과 보기
                      </summary>
                      <ul className="space-y-2 pb-2">
                        {course.accessibilitySummary.places.map((place, index) => (
                          <li
                            key={`${place.place_id}-${index}`}
                            className="bg-surface rounded-xl p-2.5"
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
                <p className="border-hairline text-steel border-t px-3.5 py-3 text-xs leading-relaxed">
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
  messageId,
  response,
  disabled,
  isSpeaking,
  isPreparing,
  onChipClick,
  onSpeak,
  onStopSpeaking,
  ttsSupported
}: {
  messageId: number;
  response: ChatResponse;
  disabled: boolean;
  isSpeaking: boolean;
  isPreparing: boolean;
  onChipClick: (message: string) => Promise<void>;
  onSpeak: (messageId: number, text: string) => void;
  onStopSpeaking: () => void;
  ttsSupported: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <DaiyuAvatar />
      <div className="border-hairline bg-background text-ink min-w-0 flex-1 rounded-2xl rounded-tl-md border px-4 py-3.5 text-sm leading-relaxed">
        <p
          data-speakable
          className="text-ink text-[15px] leading-7 font-medium break-keep whitespace-pre-line sm:text-[16px] sm:leading-7"
        >
          {formatChatDisplayText(response.message)}
        </p>
        <div className="mt-1 -mb-1.5 flex flex-wrap items-center gap-x-2">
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
            className={`focus-visible:ring-accent/40 -ml-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
              isSpeaking || isPreparing
                ? "text-accent-soft-foreground bg-accent-soft"
                : "text-steel hover:text-ink hover:bg-surface"
            }`}
            aria-label={
              isPreparing ? "음성 생성 취소" : isSpeaking ? "답변 음성 중지" : "답변 음성 재생"
            }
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
          {isPreparing && (
            <p role="status" className="text-steel text-xs">
              음성을 준비하고 있어요. 긴 답변은 시간이 더 걸릴 수 있어요.
            </p>
          )}
          {!ttsSupported ? (
            <span className="text-steel block text-xs">현재 음성 읽어주기를 사용할 수 없어요.</span>
          ) : null}
        </div>

        {response.places?.length ? <PlaceRecommendationList places={response.places} /> : null}

        {response.courses?.length ? <CourseRecommendationList courses={response.courses} /> : null}

        {response.chips.length > 0 ? (
          <div className="border-hairline mt-3 border-t pt-3">
            <span className="text-steel mb-2 block text-xs font-semibold">다음 질문</span>
            <div className="flex flex-wrap gap-2">
              {response.chips.map((chip) => (
                <button
                  type="button"
                  key={chip}
                  disabled={disabled}
                  onClick={() => void onChipClick(chip)}
                  className="border-hairline text-ink bg-background hover:bg-surface hover:border-accent focus-visible:ring-accent/40 min-h-11 max-w-full rounded-full border px-3.5 py-2 text-left text-[13px] leading-snug font-semibold break-keep transition-colors focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98] disabled:opacity-50 motion-reduce:transform-none"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
