import assert from "node:assert/strict";
import test from "node:test";
import { getSiteUrl } from "../siteUrl.ts";
import {
  buildPlaceSeoSummary,
  extractBarrierfreeGroups,
  getPlaceCategoryLabel,
  stripHtmlForSeo
} from "./placeSeo.ts";

test("getSiteUrl 은 환경변수 미설정 시 기본 운영 URL 을 반환한다", () => {
  const prevSite = process.env.NEXT_PUBLIC_SITE_URL;
  const prevVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  try {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    assert.equal(getSiteUrl(), "https://dadaeyu.vercel.app");

    process.env.NEXT_PUBLIC_SITE_URL = "https://dadaeyu.kr/";
    assert.equal(getSiteUrl(), "https://dadaeyu.kr");
  } finally {
    if (prevSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSite;
    if (prevVercel === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = prevVercel;
  }
});

test("HTML 태그 제거 및 무장애 항목 그룹화가 의미 없는 값을 걸러낸다", () => {
  assert.equal(
    stripHtmlForSeo("장애인 주차장 있음<br/>무료 &amp; 개방"),
    "장애인 주차장 있음 무료 & 개방"
  );
  assert.equal(getPlaceCategoryLabel("12"), "관광지");

  const groups = extractBarrierfreeGroups({
    parking: "장애인 주차장 있음",
    route: "없음",
    restroom: "남녀분리 장애인 화장실 있음",
    elevator: "   ",
    braileblock: "점자블록 설치"
  });

  assert.equal(groups.length, 3);
  assert.deepEqual(
    groups.map((g) => g.groupTitle),
    ["이동 · 주차 · 출입", "화장실 · 영유아", "시각 · 청각 지원"]
  );
  assert.deepEqual(
    groups[0].items.map((i) => i.label),
    ["장애인 주차"]
  );
});

test("장소 SEO 메타데이터와 JSON-LD 를 정확히 생성한다", () => {
  const summary = buildPlaceSeoSummary(
    {
      contentId: "129438",
      title: "장태산자연휴양림",
      address: "대전 서구 장안로 461",
      imageUrl: "https://example.com/jangtaesan.jpg",
      lat: 36.2181,
      lng: 127.3408,
      categoryLabel: "관광지",
      tel: "042-270-7883",
      overview: "메타세쿼이아 숲이 울창한 대전 대표 휴양림",
      usetime: "09:00~18:00",
      restdate: "연중무휴",
      usefee: "무료",
      parkingInfo: "주차 가능",
      barrierfree: {
        parking: "장애인 주차장 있음",
        restroom: "장애인 화장실 있음"
      }
    },
    "https://dadaeyu.vercel.app"
  );

  assert.equal(summary.title, "장태산자연휴양림 휠체어·장애인 화장실·주차 안내");
  assert.equal(summary.canonicalUrl, "https://dadaeyu.vercel.app/place/129438");
  assert.match(summary.description, /장애인 주차/u);
  assert.equal(summary.jsonLd["@type"], "TouristAttraction");
  assert.equal(summary.jsonLd.isAccessibleForFree, true);
});
