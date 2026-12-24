import "server-only";

import { supabase } from "@/lib/supabase";
import type { CatalogPlace } from "@/lib/chat/placeCatalog";
import { getPlaceCategoryLabel, stripHtmlForSeo } from "@/lib/seo/placeSeo";

const CACHE_TTL_MS = 10 * 60_000;
const PAGE_SIZE = 1_000;

const DISTRICTS: Record<string, string> = {
  "110": "동구",
  "140": "중구",
  "170": "서구",
  "200": "유성구",
  "230": "대덕구"
};

const ACCESSIBILITY_FIELDS = [
  "route",
  "exit",
  "elevator",
  "restroom",
  "parking",
  "wheelchair",
  "publictransport",
  "handicapetc",
  "stroller",
  "lactationroom",
  "babysparechair",
  "infantsfamilyetc",
  "braileblock",
  "helpdog",
  "guidehuman",
  "audioguide",
  "bigprint",
  "brailepromotion",
  "guidesystem",
  "blindhandicapetc",
  "signguide",
  "videoguide",
  "hearingroom",
  "hearinghandicapetc"
] as const;

type Row = Record<string, unknown>;

let cache: { expiresAt: number; places: Promise<CatalogPlace[]> } | null = null;

/** 다대유에 등록된 전체 장소. 질문마다 DB를 훑지 않도록 서버 메모리에 10분간 둔다. */
export function getPlaceCatalog(now = Date.now()): Promise<CatalogPlace[]> {
  if (cache && cache.expiresAt > now) return cache.places;
  const places = loadPlaceCatalog();
  const entry = { expiresAt: now + CACHE_TTL_MS, places };
  cache = entry;
  places.catch(() => {
    if (cache === entry) cache = null;
  });
  return places;
}

async function loadPlaceCatalog(): Promise<CatalogPlace[]> {
  const [places, details, barrierfree] = await Promise.all([
    fetchAll(
      "tb_place",
      "contentid,title,addr1,mapx,mapy,contenttypeid,ldongsigngucd,firstimage,modifiedtime",
      true
    ),
    fetchAll(
      "tb_place_detail_normalized",
      "contentid,overview,tel,infocenter,usetime,restdate,closed_weekdays,closed_holiday,usefee,parking,firstmenu,treatmenu,eventstartdate,eventenddate"
    ),
    fetchAll("tb_place_barrierfree", ["contentid", ...ACCESSIBILITY_FIELDS].join(","))
  ]);
  const detailById = new Map(details.map((row) => [String(row.contentid), row]));
  const barrierfreeById = new Map(barrierfree.map((row) => [String(row.contentid), row]));

  return places.flatMap((row): CatalogPlace[] => {
    const title = text(row.title);
    if (!title || row.contentid == null) return [];
    const contentId = String(row.contentid);
    const detail = detailById.get(contentId) ?? {};
    const access = barrierfreeById.get(contentId) ?? {};
    const address = text(row.addr1);

    return [
      {
        contentId,
        title,
        category: getPlaceCategoryLabel(row.contenttypeid as string | number | null),
        district:
          address?.match(/(동구|중구|서구|유성구|대덕구)/u)?.[1] ??
          DISTRICTS[String(row.ldongsigngucd)] ??
          null,
        address,
        lat: coordinate(row.mapy),
        lng: coordinate(row.mapx),
        image: text(row.firstimage),
        overview: text(detail.overview) ?? "",
        tel: text(detail.infocenter) ?? text(detail.tel),
        hours: text(detail.usetime),
        rest: text(detail.restdate),
        closedWeekdays: Array.isArray(detail.closed_weekdays)
          ? detail.closed_weekdays.map(Number).filter((day) => day >= 1 && day <= 7)
          : [],
        closedHoliday: detail.closed_holiday === true,
        fee: text(detail.usefee),
        parking: text(detail.parking),
        menu: [text(detail.firstmenu), text(detail.treatmenu)].filter(Boolean).join(" / ") || null,
        eventStart: text(detail.eventstartdate),
        eventEnd: text(detail.eventenddate),
        accessibility: Object.fromEntries(
          ACCESSIBILITY_FIELDS.flatMap((field) => {
            const value = text(access[field]);
            return value ? [[field, value]] : [];
          })
        ),
        updatedAt: text(row.modifiedtime)
      }
    ];
  });
}

async function fetchAll(table: string, columns: string, activeOnly = false): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = supabase.from(table).select(columns).not("contentid", "is", null);
    if (activeOnly) query = query.eq("use_yn", "Y").or("delete_yn.is.null,delete_yn.eq.N");
    const { data, error } = await query.order("contentid").range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`${table} 조회 실패: ${error.message}`);
    const page = (data ?? []) as unknown as Row[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

function text(value: unknown) {
  return typeof value === "string" ? stripHtmlForSeo(value) : null;
}

function coordinate(value: unknown) {
  const parsed = value == null || value === "" ? NaN : Number(value);
  return Number.isFinite(parsed) && parsed !== 0 ? parsed : null;
}
