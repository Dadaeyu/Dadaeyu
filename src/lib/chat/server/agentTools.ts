import "server-only";

import { compactPlaceName } from "@/lib/chat/namedPlace";
import type { ChatFacility } from "@/lib/chat/types";
import {
  distanceMeters,
  findCatalogPlace,
  findExactCatalogPlace,
  getPlaceEvidence,
  getPlacePoint,
  getVisitDayStatus,
  searchCatalog,
  type CatalogPlace,
  type LatLng
} from "@/lib/chat/placeCatalog";
import { getPlaceCatalog } from "@/lib/chat/server/placeCatalog";
import { formatChatAccessibilityText } from "@/lib/chat/presentation";
import {
  MOBILITY_SUPPORT_BOOKING,
  MOBILITY_SUPPORT_ELIGIBILITY,
  MOBILITY_SUPPORT_SERVICE
} from "@/features/home/mobilitySupportData";
import {
  formatDistance,
  type EmergencyKind,
  type EmergencyPlace
} from "@/lib/search/emergencyNearby";
import { isKstHoliday } from "@/lib/search/holiday";
import { SEONGSIMDANG_BRANCHES } from "@/lib/seongsimdangBranches";
import { fetchNearbyFacilities } from "@/lib/search/nearbyFacilities";
import { supabase } from "@/lib/supabase";
import { fetchTourWeather, formatWeatherItem } from "@/lib/tour-weather";

const SEONGSIMDANG_INFO = SEONGSIMDANG_BRANCHES.map((branch) => ({
  이름: branch.name,
  주소: branch.address,
  이동편의: branch.access,
  주차: branch.parking,
  참고: branch.tip
}));

const MY_LOCATION = "내 위치";
const DAEJEON_RECT = "127.24,36.18,127.57,36.51";
const KAKAO_TIMEOUT_MS = 4_000;

const CATEGORIES = [
  "관광지",
  "문화시설",
  "음식점",
  "쇼핑",
  "숙박",
  "레포츠",
  "축제·행사",
  "여행코스"
];
const DISTRICTS = ["동구", "중구", "서구", "유성구", "대덕구"];
const NEEDS = [
  "wheelchair",
  "stroller",
  "elderly",
  "visual_impairment",
  "hearing_impairment",
  "accessible_toilet",
  "accessible_parking",
  "public_transport"
];
const FACILITY_KINDS = [
  "charger",
  "toilet",
  "parking",
  "hospital",
  "pharmacy",
  "tourinfo"
] as const;
type FacilityKind = (typeof FACILITY_KINDS)[number];

const FIELD_LABELS: Record<string, string> = {
  route: "접근로",
  exit: "출입구",
  elevator: "엘리베이터",
  restroom: "화장실",
  parking: "장애인 주차",
  wheelchair: "휠체어 대여",
  publictransport: "대중교통",
  handicapetc: "이동 편의 기타",
  stroller: "유모차",
  lactationroom: "수유실",
  babysparechair: "유아 의자",
  infantsfamilyetc: "영유아 편의",
  braileblock: "점자블록",
  helpdog: "보조견",
  guidehuman: "안내 인력",
  audioguide: "음성 안내",
  bigprint: "큰 글자 안내",
  brailepromotion: "점자 안내물",
  guidesystem: "유도 안내",
  blindhandicapetc: "시각 편의 기타",
  signguide: "수어 안내",
  videoguide: "영상 자막 안내",
  hearingroom: "청각 지원 객실",
  hearinghandicapetc: "청각 편의 기타"
};

const NEAR_DESCRIPTION = `기준 위치. 장소·역·동네 이름, 또는 사용자가 "여기", "근처", "지금 있는 곳"이라고 하면 "${MY_LOCATION}"`;

const VISIT_DATE = {
  type: "string",
  description: "방문하려는 날 YYYY-MM-DD. 상황 안내의 달력에서 고른다. 기본은 오늘."
};

export const AGENT_TOOLS = [
  tool(
    "search_places",
    "대전의 관광지·문화시설·음식점·숙소·축제 등을 찾는다. 추천, 일정 짜기, 근처 식당·카페 찾기에 쓴다. 결과는 최대 8곳이며 거리는 직선거리다.",
    {
      keywords: {
        type: "array",
        items: { type: "string" },
        description:
          "소개·메뉴·이름에서 찾을 짧은 단어. 하나라도 맞으면 나온다. 예: 카페, 빵, 칼국수, 어린이, 공룡, 산책, 야경. 넓게 찾을 때는 비운다."
      },
      categories: { type: "array", items: { type: "string", enum: CATEGORIES } },
      district: { type: "string", enum: DISTRICTS },
      near: { type: "string", description: NEAR_DESCRIPTION },
      radius_m: { type: "integer", description: "기본 3000" },
      needs: {
        type: "array",
        items: { type: "string", enum: NEEDS },
        description: "사용자에게 필요한 이동·지원 조건. 자료에서 확인된 곳이 먼저 나온다."
      },
      indoor_only: { type: "boolean", description: "비·더위·추위 등으로 실내가 필요할 때" },
      exclude: {
        type: "array",
        items: { type: "string" },
        description: "이미 추천해서 다시 보여주지 않을 장소 이름"
      },
      visit_date: VISIT_DATE
    }
  ),
  tool(
    "get_places",
    "이름을 아는 장소의 자세한 정보(소개, 운영시간, 휴무, 요금, 주차, 전화, 화장실·출입구 등 편의)를 본다. 특정 장소 질문과 두 곳 이상 비교에 쓴다.",
    {
      names: { type: "array", items: { type: "string" }, description: "장소 이름 1~5개" },
      visit_date: VISIT_DATE
    },
    ["names"]
  ),
  tool(
    "find_facilities",
    "가까운 전동휠체어 충전기, 장애인 화장실, 장애인 주차장, 병원, 약국, 관광안내소를 거리순으로 찾는다.",
    {
      kind: { type: "string", enum: FACILITY_KINDS },
      near: { type: "string", description: NEAR_DESCRIPTION }
    },
    ["kind", "near"]
  ),
  tool(
    "check_route",
    "일정에 넣을 장소들을 방문 순서대로 넣으면 구간별 직선거리와 방문일 휴무 여부를 알려준다. 일정을 제안하기 전에 쓴다.",
    {
      names: { type: "array", items: { type: "string" }, description: "방문 순서대로 2~6곳" },
      visit_date: VISIT_DATE
    },
    ["names"]
  ),
  tool(
    "get_weather",
    "기상청 관광기후지수로 오늘 대전 날씨가 나들이에 어떤지 본다. 오늘 것만 있고 내일 이후 예보는 없다.",
    {}
  ),
  tool(
    "get_call_taxi_info",
    "교통약자 콜택시 '사랑나눔콜'의 이용 대상, 접수 방법, 전화번호를 본다.",
    {}
  )
];

const STATUS_TEXT: Record<string, string> = {
  search_places: "가볼 만한 곳을 찾고 있어요",
  get_places: "장소 정보를 확인하고 있어요",
  find_facilities: "가까운 시설을 찾고 있어요",
  check_route: "이동 거리를 재고 있어요",
  get_weather: "오늘 날씨를 보고 있어요",
  get_call_taxi_info: "이동 지원 정보를 확인하고 있어요"
};

export function getToolStatus(name: string) {
  return STATUS_TEXT[name] ?? "정보를 찾고 있어요";
}

/** 답변 한 번을 만드는 동안 도구가 찾은 것들. 카드 표시와 사실 확인에 쓴다. */
export type AgentToolState = {
  location: LatLng | null;
  /** YYYY-MM-DD (KST) */
  today: string;
  now: Date;
  signal: AbortSignal;
  places: Map<string, CatalogPlace>;
  /** 이름으로 콕 집어 조회한 장소 */
  requestedPlaces: CatalogPlace[];
  facilities: ChatFacility[];
  needs: Set<string>;
  needsLocation: boolean;
};

export async function runAgentTool(
  name: string,
  rawArguments: string,
  state: AgentToolState
): Promise<string> {
  let args: Record<string, unknown>;
  try {
    args = JSON.parse(rawArguments || "{}") as Record<string, unknown>;
  } catch {
    return "인자를 읽지 못했다. JSON 형식을 고쳐 다시 호출한다.";
  }

  try {
    switch (name) {
      case "search_places":
        return await searchPlaces(args, state);
      case "get_places":
        return await getPlaces(args, state);
      case "find_facilities":
        return await findFacilities(args, state);
      case "check_route":
        return await checkRoute(args, state);
      case "get_weather":
        return await getWeather();
      case "get_call_taxi_info":
        return getCallTaxiInfo();
      default:
        return "없는 도구다.";
    }
  } catch (error) {
    console.error(`[chat] ${name} 실패:`, error instanceof Error ? error.message : error);
    return "조회에 실패했다. 이 정보는 지금 확인할 수 없다고 솔직하게 말한다.";
  }
}

async function searchPlaces(args: Record<string, unknown>, state: AgentToolState) {
  const catalog = await getPlaceCatalog();
  const nearName = stringArg(args.near);
  const origin = nearName ? await resolveOrigin(nearName, catalog, state) : null;
  if (nearName && !origin) return missingOriginMessage(nearName, state);

  const visit = await resolveVisitDay(args.visit_date, state);
  const needs = stringList(args.needs).filter((need) => NEEDS.includes(need));
  needs.forEach((need) => state.needs.add(need));
  const search = {
    keywords: stringList(args.keywords),
    categories: stringList(args.categories).filter((item) => CATEGORIES.includes(item)),
    district: DISTRICTS.find((item) => item === args.district) ?? null,
    indoorOnly: args.indoor_only === true,
    needs,
    near: origin,
    radiusM: typeof args.radius_m === "number" ? clamp(args.radius_m, 300, 20_000) : undefined,
    // 기준이 되는 장소 자신은 "근처" 결과에서 뺀다.
    excludeTitles: [...stringList(args.exclude), ...(nearName ? [nearName] : [])],
    today: visit.date.replaceAll("-", "")
  };
  const hits = searchCatalog(catalog, search);
  if (search.keywords.some(isSeongsimdang)) {
    return JSON.stringify({
      성심당지점: SEONGSIMDANG_INFO,
      다른장소: hits.map(({ place }) => {
        state.places.set(place.contentId, place);
        return { 이름: place.title, 소개: truncate(place.overview, 120) };
      })
    });
  }
  if (!hits.length) {
    return "조건에 맞는 곳이 없다. 단어나 분류를 줄여 한 번 더 찾거나, 없다고 솔직하게 말한다.";
  }

  hits.forEach(({ place }) => state.places.set(place.contentId, place));
  return JSON.stringify(
    hits.map(({ place, distanceM, evidence }) => ({
      이름: place.title,
      분류: place.category,
      지역: place.district,
      ...(distanceM !== null ? { [`${nearName}에서`]: `직선 ${formatDistance(distanceM)}` } : {}),
      소개: truncate(place.overview, 170),
      ...(place.menu ? { 메뉴: truncate(place.menu, 60) } : {}),
      ...(place.eventStart ? { 행사기간: `${place.eventStart}~${place.eventEnd}` } : {}),
      [`${visit.label} 운영`]: describeVisitDay(place, visit),
      ...(evidence.length
        ? {
            조건확인: Object.fromEntries(
              evidence.map((item) => [
                item.label,
                item.status === "confirmed" ? (item.evidence ?? "확인됨") : "자료에 없음"
              ])
            )
          }
        : {})
    }))
  );
}

async function getPlaces(args: Record<string, unknown>, state: AgentToolState) {
  const names = stringList(args.names).slice(0, 5);
  if (!names.length) return "장소 이름이 필요하다.";
  const visit = await resolveVisitDay(args.visit_date, state);
  const catalog = await getPlaceCatalog();

  return JSON.stringify(
    names.map((name) => {
      const branches = isSeongsimdang(name) ? { 성심당지점: SEONGSIMDANG_INFO } : {};
      const { place, similar } = findCatalogPlace(catalog, isSeongsimdang(name) ? "성심당" : name);
      if (!place)
        return { 찾은이름: name, ...branches, 결과: "다대유에 등록되지 않은 장소라 정보가 없다" };
      state.places.set(place.contentId, place);
      state.requestedPlaces.push(place);
      const access = Object.entries(place.accessibility).map(([key, value]) => [
        FIELD_LABELS[key] ?? key,
        formatChatAccessibilityText(value)
      ]);
      return {
        이름: place.title,
        분류: place.category,
        주소: place.address,
        소개: truncate(place.overview, 500),
        운영시간: place.hours ?? "자료에 없음",
        휴무: place.rest ?? "자료에 없음",
        [`${visit.label} 운영`]: describeVisitDay(place, visit),
        요금: place.fee ?? "자료에 없음",
        주차: place.parking ?? "자료에 없음",
        전화: place.tel ?? "자료에 없음",
        ...(place.menu ? { 메뉴: truncate(place.menu, 120) } : {}),
        ...(place.eventStart ? { 행사기간: `${place.eventStart}~${place.eventEnd}` } : {}),
        이동편의: access.length ? Object.fromEntries(access) : "자료에 없음",
        ...branches,
        ...(similar.length ? { 비슷한이름: similar.map((item) => item.title) } : {})
      };
    })
  );
}

function isSeongsimdang(name: string) {
  return /^(?:대전)?성심당(?:$|본점|dcc|롯데|대전역)/iu.test(compactPlaceName(name));
}

type VisitDay = { date: string; label: string; weekday: number; isHoliday: boolean };

async function resolveVisitDay(value: unknown, state: AgentToolState): Promise<VisitDay> {
  const requested = stringArg(value);
  const valid = /^\d{4}-\d{2}-\d{2}$/u.test(requested) && !Number.isNaN(Date.parse(requested));
  const date = valid ? requested : state.today;
  const noon = new Date(`${date}T12:00:00+09:00`);
  return {
    date,
    label: formatDayLabel(noon),
    // getUTCDay는 일=0이라 자료 표기(월=1 … 일=7)에 맞춘다. 한국 정오는 UTC로도 같은 날이다.
    weekday: noon.getUTCDay() || 7,
    isHoliday: await isKstHoliday(noon).catch(() => false)
  };
}

export function formatDayLabel(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    weekday: "long"
  }).format(date);
}

async function findFacilities(args: Record<string, unknown>, state: AgentToolState) {
  const kind = FACILITY_KINDS.find((item) => item === args.kind);
  const nearName = stringArg(args.near);
  if (!kind || !nearName) return "kind와 near가 필요하다.";
  const origin = await resolveOrigin(nearName, await getPlaceCatalog(), state);
  if (!origin) return missingOriginMessage(nearName, state);

  const found = await loadFacilities(kind, origin, state.now);
  const nearest = found.slice(0, 5);
  if (!nearest.length) return "가까운 곳을 찾지 못했다.";

  state.facilities = nearest.map((item) => ({
    name: item.name,
    kind,
    address: item.address,
    phone: item.phone,
    distanceText: formatDistance(item.distanceM),
    availability: item.availability ?? "unknown",
    hoursText: item.hoursText ?? null,
    lat: item.lat,
    lng: item.lng
  }));
  return JSON.stringify(
    nearest.map((item) => ({
      이름: item.name,
      거리: `직선 ${formatDistance(item.distanceM)}`,
      주소: item.address,
      전화: item.phone ?? "자료에 없음",
      지금:
        item.availability === "open"
          ? "운영시간 안"
          : item.availability === "closed"
            ? "운영시간 아님"
            : "운영 여부 확인 필요",
      ...(item.hoursText ? { 운영시간: item.hoursText } : {}),
      ...(item.note ? { 참고: truncate(item.note, 110) } : {})
    }))
  );
}

async function checkRoute(args: Record<string, unknown>, state: AgentToolState) {
  const names = stringList(args.names).slice(0, 6);
  if (names.length < 2) return "두 곳 이상 필요하다.";
  const visit = await resolveVisitDay(args.visit_date, state);
  const catalog = await getPlaceCatalog();
  const stops = names.map((name) => ({ name, place: findCatalogPlace(catalog, name).place }));
  const missing = stops.filter((stop) => !stop.place).map((stop) => stop.name);
  if (missing.length) return `등록되지 않은 장소: ${missing.join(", ")}. 다른 곳으로 바꾼다.`;

  return JSON.stringify(
    stops.map(({ place }, index) => {
      const current = place!;
      state.places.set(current.contentId, current);
      const previous = index > 0 ? stops[index - 1].place : null;
      const from = previous ? getPlacePoint(previous) : null;
      const to = getPlacePoint(current);
      return {
        순서: index + 1,
        이름: current.title,
        [`${visit.label} 운영`]: describeVisitDay(current, visit),
        운영시간: current.hours ? truncate(current.hours, 160) : "자료에 없음",
        ...(previous
          ? {
              앞장소에서:
                from && to ? `직선 ${formatDistance(distanceMeters(from, to))}` : "거리 모름"
            }
          : {})
      };
    })
  );
}

async function getWeather() {
  const weather = await fetchTourWeather({ location: "대전", weatherSensitive: true });
  if (weather.status !== "ready" || !weather.items.length) {
    return "지금은 날씨 자료를 볼 수 없다. 현재 날씨를 아는 것처럼 말하지 않는다.";
  }
  return `오늘 하루의 값이다. 내일 이후 날씨는 모른다. 기상청 관광기후지수: ${weather.items.slice(0, 3).map(formatWeatherItem).join(" / ")}`;
}

function getCallTaxiInfo() {
  return JSON.stringify({
    이름: MOBILITY_SUPPORT_SERVICE.name,
    운영: MOBILITY_SUPPORT_SERVICE.operator,
    전화: MOBILITY_SUPPORT_SERVICE.phone,
    이용대상: MOBILITY_SUPPORT_ELIGIBILITY,
    접수: MOBILITY_SUPPORT_BOOKING.map((item) => `${item.label}: ${item.value}`),
    자료확인일: MOBILITY_SUPPORT_SERVICE.checkedAt,
    안내: "처음 이용하면 회원 가입과 서류 접수가 필요하다. 요금은 자료에 없다."
  });
}

async function loadFacilities(
  kind: FacilityKind,
  origin: LatLng,
  now: Date
): Promise<EmergencyPlace[]> {
  if (kind !== "parking") {
    return fetchNearbyFacilities(kind satisfies EmergencyKind, origin.lat, origin.lng, now);
  }

  // 장애인 주차장은 챗봇 자료(대전 공공데이터)에만 있다.
  const { data, error } = await supabase
    .schema("chatbot")
    .from("chunks")
    .select("id,metadata")
    .eq("metadata->>source_type", "accessible_parking")
    .limit(1_000);
  if (error) throw new Error(`장애인 주차장 조회 실패: ${error.message}`);
  return (data ?? [])
    .flatMap((row): EmergencyPlace[] => {
      const meta = row.metadata as Record<string, unknown>;
      const lat = Number(meta.latitude);
      const lng = Number(meta.longitude);
      const name = stringArg(meta.title);
      if (!name || !meta.latitude || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
      return [
        {
          id: String(row.id),
          kind: "tourinfo",
          name,
          lat,
          lng,
          phone: null,
          address: stringArg(meta.address) || null,
          distanceM: distanceMeters(origin, { lat, lng }),
          placeUrl: null
        }
      ];
    })
    .filter((item) => (item.distanceM ?? Infinity) <= 3_000)
    .sort((a, b) => (a.distanceM ?? 0) - (b.distanceM ?? 0));
}

async function resolveOrigin(
  name: string,
  catalog: readonly CatalogPlace[],
  state: AgentToolState
): Promise<LatLng | null> {
  if (name === MY_LOCATION) {
    if (!state.location) state.needsLocation = true;
    return state.location;
  }
  const exact = findExactCatalogPlace(catalog, name);
  const exactPoint = exact ? getPlacePoint(exact) : null;
  if (exactPoint) return exactPoint;

  const kakaoPoint = await findKakaoPoint(name, state.signal);
  if (kakaoPoint) return kakaoPoint;
  const similar = findCatalogPlace(catalog, name).place;
  return similar ? getPlacePoint(similar) : null;
}

async function findKakaoPoint(name: string, signal: AbortSignal): Promise<LatLng | null> {
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return null;
  const params = new URLSearchParams({ query: name, rect: DAEJEON_RECT, size: "1" });
  try {
    const response = await fetch(
      `https://dapi.kakao.com/v2/local/search/keyword.json?${params.toString()}`,
      {
        headers: { Authorization: `KakaoAK ${key}` },
        cache: "no-store",
        signal: AbortSignal.any([signal, AbortSignal.timeout(KAKAO_TIMEOUT_MS)])
      }
    );
    if (!response.ok) return null;
    const data = (await response.json()) as { documents?: { x?: string; y?: string }[] };
    const lat = Number(data.documents?.[0]?.y);
    const lng = Number(data.documents?.[0]?.x);
    return data.documents?.length && Number.isFinite(lat) && Number.isFinite(lng)
      ? { lat, lng }
      : null;
  } catch {
    return null;
  }
}

function missingOriginMessage(name: string, state: AgentToolState) {
  return state.needsLocation
    ? "사용자의 현재 위치를 모른다. 화면에 '내 위치로 찾기' 버튼이 나오니, 버튼을 누르거나 가까운 역·동네 이름을 알려 달라고 짧게 말한다."
    : `대전에서 '${name}' 위치를 찾지 못했다. 가까운 역이나 동네 이름을 물어본다.`;
}

function describeVisitDay(place: CatalogPlace, visit: VisitDay) {
  switch (getVisitDayStatus(place, visit.weekday, visit.isHoliday)) {
    case "closed_day":
      return `쉬는 요일(휴무 안내: ${truncate(place.rest ?? "", 80)})`;
    case "closed_holiday":
      return `공휴일 휴무 규정이 있음. 휴무 안내를 읽고 판단: ${truncate(place.rest ?? "공휴일 휴무", 80)}`;
    case "no_closing_found":
      return visit.isHoliday
        ? "정기 휴무일은 아님. 공휴일이라 운영이 다를 수 있음"
        : "정기 휴무일은 아님";
    default:
      return "휴무 자료 없음";
  }
}

export function getCatalogEvidence(place: CatalogPlace, needs: Iterable<string>) {
  return getPlaceEvidence(place, [...needs]);
}

function tool(
  name: string,
  description: string,
  properties: Record<string, unknown>,
  required: string[] = []
) {
  return {
    type: "function" as const,
    function: { name, description, parameters: { type: "object", properties, required } }
  };
}

function stringArg(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.map(stringArg).filter(Boolean).slice(0, 12) : [];
}

function truncate(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
