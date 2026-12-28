import type { TourismSharedCourse } from "../supabase/types";
import type { AccessibilityNeedEvidence } from "./accessibilityEvidence";

type Confidence = "high" | "medium" | "low";

export type ChatResponse = {
  message: string;
  card?: {
    title: string;
    rows: string[];
    source: string;
  };
  places?: PlaceRecommendation[];
  accessibilityNeeds?: string[];
  courses?: TourismSharedCourse[];
  facilities?: ChatFacility[];
  /** 사용자의 현재 위치가 있어야 답할 수 있는 질문이면 true. 화면이 위치 버튼을 보여준다. */
  needsLocation?: boolean;
  chips: string[];
  confidence: Confidence;
  sources: string[];
};

/** 다유가 찾은 주변 편의시설(충전기·화장실·주차장·병원 등) */
export type ChatFacility = {
  name: string;
  kind: "charger" | "toilet" | "parking" | "hospital" | "pharmacy" | "tourinfo";
  address: string | null;
  phone: string | null;
  distanceText: string;
  availability: "open" | "closed" | "unknown";
  hoursText: string | null;
  lat: number;
  lng: number;
};

/** 스트리밍 답변 한 줄(NDJSON). text는 지금까지의 전체 글이다. */
export type ChatStreamEvent =
  | { type: "status"; text: string }
  | { type: "text"; text: string }
  | { type: "done"; response: ChatResponse }
  | { type: "error"; error: string };

export type PlaceRecommendation = {
  contentId: string | null;
  title: string;
  image?: string | null;
  category: string | null;
  address: string | null;
  tel: string | null;
  activity: string;
  tourDetails?: string[];
  accessibility: string[];
  accessibilityEvidence?: AccessibilityNeedEvidence[];
  informationUpdatedAt?: string | null;
  latitude: string | null;
  longitude: string | null;
  source: string | null;
};

export type Message =
  | {
      id: number;
      role: "assistant";
      content: ChatResponse;
    }
  | {
      id: number;
      role: "user";
      text: string;
    };
