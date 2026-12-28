const MAX_HISTORY_ITEMS = 16;
const MAX_HISTORY_CONTENT_LENGTH = 1_200;
const MAX_CONTEXT_PLACE_TITLES = 5;

export type ChatHistoryItem = {
  role: "assistant" | "user";
  content: string;
  placeTitles: string[];
};

/** 클라이언트가 보낸 이전 대화에서 쓸 수 있는 항목만 남긴다. */
export function normalizeChatHistory(value: unknown): ChatHistoryItem[] {
  if (!Array.isArray(value)) return [];

  return value.slice(-MAX_HISTORY_ITEMS).flatMap((item): ChatHistoryItem[] => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (record.role !== "assistant" && record.role !== "user") return [];
    const content =
      typeof record.content === "string"
        ? record.content.trim().slice(0, MAX_HISTORY_CONTENT_LENGTH)
        : "";
    if (!content) return [];

    const placeTitles = Array.isArray(record.placeTitles)
      ? record.placeTitles
          .filter((title): title is string => typeof title === "string")
          .map((title) => title.trim().slice(0, 80))
          .filter(Boolean)
      : [];
    return [
      {
        role: record.role,
        content,
        placeTitles: Array.from(new Set(placeTitles)).slice(0, MAX_CONTEXT_PLACE_TITLES)
      }
    ];
  });
}

/** 사용자가 버튼을 눌러 공유한 위치. 한국 밖이거나 형식이 틀리면 쓰지 않는다. */
export function normalizeChatLocation(value: unknown): { lat: number; lng: number } | null {
  if (!value || typeof value !== "object") return null;
  const { lat, lng } = value as Record<string, unknown>;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  return lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132 ? { lat, lng } : null;
}
