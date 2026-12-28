import { compactPlaceName } from "./namedPlace.ts";
import { formatChatDisplayText } from "./presentation.ts";

/** 모델이 답변 끝에 이어질 질문을 적는 표시. 이 뒤는 말풍선에 보이지 않는다. */
export const SUGGESTION_MARKER = "[[다음]]";

/** 아직 다 도착하지 않은 표시가 화면에 잠깐 보이지 않도록 안전하게 보여줄 수 있는 앞부분만 고른다. */
export function getVisibleAnswer(raw: string) {
  const markerIndex = raw.indexOf("[[");
  const visible = markerIndex >= 0 ? raw.slice(0, markerIndex) : raw.replace(/\[$/u, "");
  return cleanAnswerText(visible);
}

export function cleanAnswerText(value: string) {
  return formatChatDisplayText(value)
    .replace(/\*\*|__|`/gu, "")
    .replace(/^#{1,6}\s+/gmu, "")
    .replace(/^\s*[-*•]\s+/gmu, "")
    .replace(/\[([^\]\n]+)\]\((?:https?:\/\/|\/)[^)\s]*\)/gu, "$1");
}

export function parseSuggestions(raw: string, limit = 3) {
  const markerIndex = raw.indexOf(SUGGESTION_MARKER);
  if (markerIndex < 0) return [];
  const suggestions = raw
    .slice(markerIndex + SUGGESTION_MARKER.length)
    .split(/[|\n]/u)
    .map((item) => cleanAnswerText(item).replace(/^["'“”[]+|["'“”\]]+$/gu, ""))
    .filter((item) => item.length >= 2 && item.length <= 40);
  return Array.from(new Set(suggestions)).slice(0, limit);
}

const PHONE_PATTERN = /(?<![\d-])(?:0\d{1,3}-\d{3,4}-\d{4}|1\d{3}-\d{4})(?!\d)/gu;

/**
 * 근거에 없는 전화번호를 지운다. 잘못된 번호로 전화하게 만드는 것이 가장 해로운 실수라 코드로 막는다.
 * "042-270-8452~3" 같은 표기도 있어 숫자만 남겨 비교한다.
 */
export function removeUnverifiedPhones(answer: string, evidence: string) {
  const known = evidence.replace(/[-()\s]/gu, "");
  return answer.replace(PHONE_PATTERN, (phone) =>
    known.includes(phone.replaceAll("-", "")) ? phone : "공식 안내처"
  );
}

/** 답변에 실제로 이름이 나온 장소를 나온 순서대로 고른다. 긴 이름에 포함된 짧은 이름은 세지 않는다. */
export function selectMentionedPlaces<T extends { title: string }>(
  answer: string,
  places: readonly T[],
  limit = 5
): T[] {
  // 일정은 "오전 · 장소" 줄의 순서가 방문 순서다. 소개 글에서 먼저 나온 이름보다 앞세운다.
  const stops = answer.match(/^.{1,16} · .+$/gmu) ?? [];
  let text = compactPlaceName([...stops, answer].join(" "));
  const mentioned: { place: T; index: number }[] = [];
  const byLength = places
    .map((place) => ({ place, name: compactPlaceName(place.title) }))
    .filter(({ name }) => name.length >= 2)
    .sort((a, b) => b.name.length - a.name.length);
  for (const { place, name } of byLength) {
    const index = text.indexOf(name);
    if (index < 0) continue;
    mentioned.push({ place, index });
    text = text.replaceAll(name, " ".repeat(name.length));
  }
  return mentioned
    .sort((a, b) => a.index - b.index)
    .slice(0, limit)
    .map(({ place }) => place);
}
