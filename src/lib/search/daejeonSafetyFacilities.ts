import type { EmergencyAvailability, EmergencyPlace } from "./emergencyNearby";

type TimeWindow = {
  /** 0~1440 (예: 09:00 = 540, 24:00 = 1440) */
  startMin: number;
  endMin: number;
};

export type FacilitySchedule = {
  weekday: TimeWindow | null;
  saturday: TimeWindow | null;
  sunday: TimeWindow | null;
  /** 매주 쉬는 요일(0=일..6=토) */
  closedDays?: readonly number[];
  label: string;
};

type CuratedSafetyFacility = {
  id: string;
  kind: "charger" | "toilet";
  name: string;
  lat: number;
  lng: number;
  address: string;
  phone: string | null;
  schedule: FacilitySchedule;
  /** 휴관 등으로 지금 이용할 수 있는지 확실하지 않은 곳 — 시각과 무관하게 "확인 필요"로 표시한다. */
  needsCheck?: boolean;
  badges: string[];
  note: string;
  sourceLabel: string;
};

const METRO_SCHEDULE: FacilitySchedule = {
  weekday: { startMin: 5 * 60 + 30, endMin: 24 * 60 },
  saturday: { startMin: 5 * 60 + 30, endMin: 24 * 60 },
  sunday: { startMin: 5 * 60 + 30, endMin: 24 * 60 },
  label: "매일 05:30~24:00 · 주말·야간 가능"
};

const OFFICE_SCHEDULE: FacilitySchedule = {
  weekday: { startMin: 9 * 60, endMin: 18 * 60 },
  saturday: null,
  sunday: null,
  label: "평일 09:00~18:00 · 주말·공휴일·야간 불가"
};

const PARK_EXTENDED_SCHEDULE: FacilitySchedule = {
  weekday: { startMin: 6 * 60, endMin: 22 * 60 },
  saturday: { startMin: 6 * 60, endMin: 22 * 60 },
  sunday: { startMin: 6 * 60, endMin: 22 * 60 },
  label: "매일 06:00~22:00 · 주말 가능"
};

const ALWAYS_OPEN_SCHEDULE: FacilitySchedule = {
  weekday: { startMin: 0, endMin: 24 * 60 },
  saturday: { startMin: 0, endMin: 24 * 60 },
  sunday: { startMin: 0, endMin: 24 * 60 },
  label: "24시간 연중무휴"
};

const TOUR_DAY_SCHEDULE: FacilitySchedule = {
  weekday: { startMin: 9 * 60, endMin: 18 * 60 },
  saturday: { startMin: 9 * 60, endMin: 18 * 60 },
  sunday: { startMin: 9 * 60, endMin: 18 * 60 },
  label: "매일 09:00~18:00 · 주말 가능"
};

const MUSEUM_SCHEDULE: FacilitySchedule = {
  ...TOUR_DAY_SCHEDULE,
  closedDays: [1],
  label: "화~일 09:00~18:00 · 월요일 휴관"
};

/**
 * 대전 주요 거점(도시철도 1호선·관광지·터미널·구청) 전동휠체어 급속충전기 안내 데이터.
 * 관공서 실내는 평일 주간만, 지하철역·터미널·주요 공원은 주말·야간 이용 가능으로 구분한다.
 */
export const DAEJEON_WHEELCHAIR_CHARGERS: readonly CuratedSafetyFacility[] = [
  {
    id: "chg_metro_daejeon",
    kind: "charger",
    name: "대전역(1호선) 대합실 급속충전기",
    lat: 36.3315,
    lng: 127.4337,
    address: "동구 중앙로 지하 218 (지하 1층 엘리베이터 인근)",
    phone: "042-539-3114",
    schedule: METRO_SCHEDULE,
    badges: ["고속 2대", "실내·야간 가능", "KTX 환승"],
    note: "KTX 대전역 서광장 엘리베이터와 연결된 지하 대합실에서 주말·야간에도 이용할 수 있어요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_metro_jungangno",
    kind: "charger",
    name: "중앙로역 대합실 급속충전기",
    lat: 36.3286,
    lng: 127.4258,
    address: "중구 중앙로 지하 145 (성심당 본점 인근)",
    phone: "042-539-3114",
    schedule: METRO_SCHEDULE,
    badges: ["고속 2대", "실내·야간 가능", "성심당 본점 인근"],
    note: "으능정이·성심당 본점 방문 전후로 충전하기 좋은 실내 충전소예요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_metro_seodaejeon",
    kind: "charger",
    name: "서대전네거리역 대합실 급속충전기",
    lat: 36.3224,
    lng: 127.4126,
    address: "중구 계룡로 지하 889 (대합실 고객안내실 옆)",
    phone: "042-539-3114",
    schedule: METRO_SCHEDULE,
    badges: ["고속 2대", "실내·야간 가능"],
    note: "서대전공원·오류동 이동 시 들르기 편한 지하철 역사 내 충전기예요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_metro_cityhall",
    kind: "charger",
    name: "시청역 대합실 급속충전기",
    lat: 36.3515,
    lng: 127.3868,
    address: "서구 둔산중로 지하 55 (개찰구 밖 엘리베이터 옆)",
    phone: "042-539-3114",
    schedule: METRO_SCHEDULE,
    badges: ["고속 2대", "실내·야간 가능"],
    note: "둔산동·보라매공원 이동 중 주말이나 저녁에도 안전하게 충전할 수 있어요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_metro_govcomplex",
    kind: "charger",
    name: "정부청사역 대합실 급속충전기",
    lat: 36.3575,
    lng: 127.3813,
    address: "서구 한밭대로 지하 744 (대합실 1층)",
    phone: "042-539-3114",
    schedule: METRO_SCHEDULE,
    badges: ["고속 2대", "실내·야간 가능"],
    note: "한밭수목원·둔산선사유적지 방면 이동 전 충전하기 좋아요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_metro_yuseong",
    kind: "charger",
    name: "유성온천역 대합실 급속충전기",
    lat: 36.3538,
    lng: 127.3415,
    address: "유성구 계룡로 지하 97 (대합실 엘리베이터 옆)",
    phone: "042-539-3114",
    schedule: METRO_SCHEDULE,
    badges: ["고속 2대", "실내·야간 가능", "족욕체험장 인근"],
    note: "유성온천 족욕체험장·갑천 산책 전후 충전하기 좋은 실내 충전기예요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_metro_banseok",
    kind: "charger",
    name: "반석역 대합실 급속충전기",
    lat: 36.3924,
    lng: 127.3143,
    address: "유성구 북유성대로 지하 303",
    phone: "042-539-3114",
    schedule: METRO_SCHEDULE,
    badges: ["고속 2대", "실내·야간 가능"],
    note: "지하철 1호선 종점 대합실 내에 있어 주말·야간에도 이용 가능해요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_hanbat_arboretum",
    kind: "charger",
    name: "한밭수목원 동원 안내소 옆 충전소",
    lat: 36.3688,
    lng: 127.3881,
    address: "서구 둔산대로 169 (한밭수목원 동원 입구)",
    phone: "042-270-8452",
    schedule: PARK_EXTENDED_SCHEDULE,
    badges: ["고속 2대", "주말 가능", "단차 없음"],
    note: "수목원·시립미술관·예술의전당 권역 산책 중 들르기 좋은 충전소예요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_expo_science",
    kind: "charger",
    name: "국립중앙과학관 종합안내센터 충전기",
    lat: 36.3756,
    lng: 127.3765,
    address: "유성구 대덕대로 481 (중앙광장 안내센터)",
    phone: "042-601-7979",
    schedule: MUSEUM_SCHEDULE,
    badges: ["고속 2대", "주말 가능", "실내"],
    note: "엑스포과학공원·한빛탑·성심당 DCC점과 가까운 실내 충전기예요. 월요일은 휴관이에요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_oworld",
    kind: "charger",
    name: "대전오월드 정문 고객안내실 충전기",
    lat: 36.2896,
    lng: 127.3976,
    address: "중구 사정공원로 70 (정문 매표소 옆)",
    phone: "042-580-4820",
    schedule: TOUR_DAY_SCHEDULE,
    badges: ["고속 2대", "주말 가능", "휠체어 대여"],
    note: "오월드 관람 전후 정문 고객안내실에서 충전 및 수동휠체어 대여가 가능해요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_jangtaesan",
    kind: "charger",
    name: "장태산자연휴양림 관리사무소 충전기",
    lat: 36.218,
    lng: 127.3392,
    address: "서구 장안로 461 (주차장 옆 관리사무소)",
    phone: "042-270-7883",
    schedule: TOUR_DAY_SCHEDULE,
    badges: ["고속 1대", "주말 가능"],
    note: "메타세쿼이아 무장애 데크길 진입 전 관리사무소 앞에서 충전할 수 있어요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_daecheong",
    kind: "charger",
    name: "대청댐 물문화관 1층 급속충전기",
    lat: 36.4745,
    lng: 127.4815,
    address: "대덕구 대청로 618-136 (물문화관 1층 안내데스크 옆)",
    phone: "042-930-7332",
    schedule: TOUR_DAY_SCHEDULE,
    needsCheck: true,
    badges: ["고속 1대", "휴관 여부 확인", "실내"],
    note: "카카오맵에 임시휴관으로 표시된 곳이에요. 가기 전에 전화로 문을 여는지 확인해 주세요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_terminal",
    kind: "charger",
    name: "대전복합터미널 서관 1층 급속충전기",
    lat: 36.3509,
    lng: 127.4372,
    address: "동구 동서대로 1689 (서관 1층 승차장 안내소 인근)",
    phone: "1668-3300",
    schedule: ALWAYS_OPEN_SCHEDULE,
    badges: ["고속 2대", "24시간 개방", "시외·고속버스"],
    note: "터미널 이용객과 인근 방문객 모두 야간·주말 포함 24시간 충전할 수 있어요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_office_seogu",
    kind: "charger",
    name: "서구청 민원실 전동보장구 충전기",
    lat: 36.3554,
    lng: 127.3838,
    address: "서구 둔산서로 100 (본관 1층 민원실)",
    phone: "042-288-2114",
    schedule: OFFICE_SCHEDULE,
    badges: ["고속 1대", "관공서 실내"],
    note: "평일 낮에는 쾌적하지만 18시 이후와 주말에는 청사 문이 닫혀 이용할 수 없어요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_office_donggu",
    kind: "charger",
    name: "동구청 1층 로비 전동보장구 충전기",
    lat: 36.312,
    lng: 127.4548,
    address: "동구 동구청로 147 (1층 로비)",
    phone: "042-251-4114",
    schedule: OFFICE_SCHEDULE,
    badges: ["고속 1대", "관공서 실내"],
    note: "평일 주간만 이용 가능합니다. 주말·야간에는 인근 지하철역을 이용해 주세요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_office_junggu",
    kind: "charger",
    name: "중구청 민원봉사실 전동보장구 충전기",
    lat: 36.3257,
    lng: 127.4214,
    address: "중구 중앙로 100 (본관 1층)",
    phone: "042-606-6114",
    schedule: OFFICE_SCHEDULE,
    badges: ["고속 1대", "관공서 실내"],
    note: "평일 09:00~18:00 운영. 주말·야간에는 도보권 중앙로역 충전기를 이용해 주세요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_office_yuseong",
    kind: "charger",
    name: "유성구청 민원여권과 전동보장구 충전기",
    lat: 36.3623,
    lng: 127.3561,
    address: "유성구 대학로 211 (본관 1층)",
    phone: "042-611-2114",
    schedule: OFFICE_SCHEDULE,
    badges: ["고속 1대", "관공서 실내"],
    note: "평일 주간 전용입니다. 주말·야간에는 유성온천역 대합실 충전기를 이용해 주세요.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  },
  {
    id: "chg_office_daedeok",
    kind: "charger",
    name: "대덕구청 민원실 전동보장구 충전기",
    lat: 36.3466,
    lng: 127.4157,
    address: "대덕구 대전로1033번길 20 (본관 1층)",
    phone: "042-608-6114",
    schedule: OFFICE_SCHEDULE,
    badges: ["고속 1대", "관공서 실내"],
    note: "평일 주간만 이용할 수 있습니다.",
    sourceLabel: "대전 전동휠체어 충전소 안내"
  }
];

/**
 * 대전 주요 거점 개방 장애인 화장실(24시간 공원·역사·터미널 등).
 * Supabase tb_place_barrierfree 의 관광지 장애인 화장실과 합쳐서 제공한다.
 */
export const DAEJEON_OPEN_ACCESSIBLE_TOILETS: readonly CuratedSafetyFacility[] = [
  {
    id: "toi_daejeon_station",
    kind: "toilet",
    name: "대전역 서광장 1층 개방 장애인화장실",
    lat: 36.3326,
    lng: 127.434,
    address: "동구 중앙로 215 (KTX 서광장 엘리베이터 앞)",
    phone: "1544-7788",
    schedule: METRO_SCHEDULE,
    badges: ["전동 회전 가능", "자동문", "기저귀교환대"],
    note: "KTX 하차 후 바로 이용 가능한 넓은 다목적 화장실이에요.",
    sourceLabel: "대전 개방 장애인화장실 안내"
  },
  {
    id: "toi_cityhall_1f",
    kind: "toilet",
    name: "대전시청 1층 남녀분리 장애인화장실",
    lat: 36.3504,
    lng: 127.3845,
    address: "서구 둔산로 100 (1층 로비 동측)",
    phone: "042-120",
    schedule: OFFICE_SCHEDULE,
    badges: ["전동 회전 가능", "남녀분리", "자동문"],
    note: "내부 폭이 넓고 기저귀 교환대가 함께 있어요(평일 주간 개방).",
    sourceLabel: "대전 개방 장애인화장실 안내"
  },
  {
    id: "toi_boramae_park",
    kind: "toilet",
    name: "보라매공원 공중 장애인화장실",
    lat: 36.3477,
    lng: 127.3855,
    address: "서구 탄방동 589 (보라매공원)",
    phone: null,
    schedule: ALWAYS_OPEN_SCHEDULE,
    badges: ["24시간 개방", "경사로 진입"],
    note: "시청·둔산동 인근에서 주말·야간에도 24시간 열려 있는 공중 화장실이에요.",
    sourceLabel: "대전 개방 장애인화장실 안내"
  },
  {
    id: "toi_hanbat_dongwon",
    kind: "toilet",
    name: "한밭수목원 동원 광장 장애인화장실",
    lat: 36.3684,
    lng: 127.3887,
    address: "서구 둔산대로 169 (동원 입구 광장)",
    phone: "042-270-8452",
    schedule: PARK_EXTENDED_SCHEDULE,
    badges: ["전동 회전 가능", "남녀분리", "주말 가능"],
    note: "단차 없이 바로 진입할 수 있고 내부 공간이 넉넉해요.",
    sourceLabel: "대전 개방 장애인화장실 안내"
  },
  {
    id: "toi_yuseong_footbath",
    kind: "toilet",
    name: "유성온천 족욕체험장 공중 장애인화장실",
    lat: 36.3548,
    lng: 127.3479,
    address: "유성구 봉명동 574-6 (족욕체험장 옆)",
    phone: "042-611-2445",
    schedule: ALWAYS_OPEN_SCHEDULE,
    badges: ["24시간 개방", "경사로 진입", "자동문"],
    note: "유성온천역과 족욕체험장 사이 평지 동선에 있어 접근이 편해요.",
    sourceLabel: "대전 개방 장애인화장실 안내"
  },
  {
    id: "toi_terminal",
    kind: "toilet",
    name: "대전복합터미널 서관 1층 장애인화장실",
    lat: 36.3511,
    lng: 127.4368,
    address: "동구 동서대로 1689 (서관 1층 대합실)",
    phone: "1668-3300",
    schedule: ALWAYS_OPEN_SCHEDULE,
    badges: ["24시간 개방", "남녀분리", "자동문"],
    note: "야간·주말에도 상시 개방되어 있어요.",
    sourceLabel: "대전 개방 장애인화장실 안내"
  },
  {
    id: "toi_seodaejeon_park",
    kind: "toilet",
    name: "서대전공원 공중 장애인화장실",
    lat: 36.3212,
    lng: 127.4124,
    address: "중구 계룡로904번길 30 (서대전공원)",
    phone: null,
    schedule: ALWAYS_OPEN_SCHEDULE,
    badges: ["24시간 개방", "경사로 진입"],
    note: "서대전네거리역 인근 24시간 개방 공중 장애인화장실이에요.",
    sourceLabel: "대전 개방 장애인화장실 안내"
  }
];

/** 두 WGS84 좌표 사이의 거리(m)를 하버사인 공식으로 계산한다. */
export function computeDistanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/** 주어진 Date 를 Asia/Seoul 기준 요일(0=일..6=토)과 분(0~1439)으로 변환한다. */
export function getKstClockParts(now: Date = new Date()): {
  dayOfWeek: number;
  minutes: number;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(now);

  const weekdayStr = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hourRaw = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
  const minuteRaw = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  };
  return {
    dayOfWeek: dayMap[weekdayStr] ?? 1,
    minutes: hour * 60 + minuteRaw
  };
}

/** 현재 KST 시각 기준 시설 이용 가능 여부를 판정한다. 공휴일은 일요일 운영시간을 따른다. */
export function evaluateFacilityAvailability(
  schedule: FacilitySchedule,
  now: Date = new Date(),
  isHoliday = false
): EmergencyAvailability {
  const { dayOfWeek, minutes } = getKstClockParts(now);
  if (schedule.closedDays?.includes(dayOfWeek)) return "closed";
  const window =
    isHoliday || dayOfWeek === 0
      ? schedule.sunday
      : dayOfWeek === 6
        ? schedule.saturday
        : schedule.weekday;
  if (!window) return "closed";
  if (minutes >= window.startMin && minutes < window.endMin) return "open";
  return "closed";
}

function toEmergencyPlace(
  facility: CuratedSafetyFacility,
  centerLat: number,
  centerLng: number,
  now: Date,
  isHoliday: boolean
): EmergencyPlace {
  return {
    id: `emg_${facility.kind}_${facility.id}`,
    kind: facility.kind,
    name: facility.name,
    lat: facility.lat,
    lng: facility.lng,
    phone: facility.phone,
    address: facility.address,
    distanceM: computeDistanceM(centerLat, centerLng, facility.lat, facility.lng),
    placeUrl: `https://map.kakao.com/link/map/${encodeURIComponent(facility.name)},${facility.lat},${facility.lng}`,
    hoursText: facility.schedule.label,
    availability: facility.needsCheck
      ? "unknown"
      : evaluateFacilityAvailability(facility.schedule, now, isHoliday),
    badges: [...facility.badges],
    note: facility.note,
    sourceLabel: facility.sourceLabel
  };
}

export function findNearbyDaejeonChargers(
  lat: number,
  lng: number,
  radiusM = 5000,
  now: Date = new Date(),
  isHoliday = false
): EmergencyPlace[] {
  const all = DAEJEON_WHEELCHAIR_CHARGERS.map((f) =>
    toEmergencyPlace(f, lat, lng, now, isHoliday)
  ).sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity));
  const within = all.filter((p) => (p.distanceM ?? Infinity) <= radiusM);
  return within.length > 0 ? within : all.slice(0, 3);
}

export function findNearbyDaejeonToilets(
  lat: number,
  lng: number,
  radiusM = 3000,
  now: Date = new Date(),
  isHoliday = false
): EmergencyPlace[] {
  const all = DAEJEON_OPEN_ACCESSIBLE_TOILETS.map((f) =>
    toEmergencyPlace(f, lat, lng, now, isHoliday)
  ).sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity));
  return all.filter((p) => (p.distanceM ?? Infinity) <= radiusM);
}

/** tb_place_barrierfree.restroom 텍스트에서 핵심 편의 배지를 추출한다. */
export function extractRestroomBadges(restroomText: string): string[] {
  const text = restroomText.trim();
  const badges: string[] = ["장애인 화장실"];
  if (/남녀\s*구분|남녀\s*분리|남·여/u.test(text)) badges.push("남녀분리");
  if (/자동문|슬라이딩|미닫이/u.test(text)) badges.push("자동문");
  if (/기저귀|유아/u.test(text)) badges.push("기저귀교환대");
  if (/비상벨/u.test(text)) badges.push("비상벨");
  return badges.slice(0, 3);
}

export function isConfirmedRestroomText(restroomText: string | null | undefined): boolean {
  if (!restroomText) return false;
  const trimmed = restroomText.trim();
  if (!trimmed) return false;
  return !/^(없음|미설치|불가|해당\s*없음|-)$/u.test(trimmed);
}

/** 거리 80m 이내의 중복 장소(같은 위치의 큐레이션+외부 API)를 제거하며 병합한다. */
export function mergeSafetyPlaces(
  primary: EmergencyPlace[],
  secondary: EmergencyPlace[],
  dedupeDistanceM = 80
): EmergencyPlace[] {
  const merged = [...primary];
  for (const item of secondary) {
    const duplicate = merged.some(
      (existing) =>
        existing.name === item.name ||
        computeDistanceM(existing.lat, existing.lng, item.lat, item.lng) <= dedupeDistanceM
    );
    if (!duplicate) merged.push(item);
  }
  return merged.sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity));
}
