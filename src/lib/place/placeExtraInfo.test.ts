import assert from "node:assert/strict";
import test from "node:test";
import { buildPlaceExtraInfo, extractDiscountInfo, formatSourceDate } from "./placeExtraInfo.ts";

test("할인 정보는 discountinfo 를 먼저, 없으면 요금 문구의 감면 줄만 쓴다", () => {
  assert.deepEqual(extractDiscountInfo("장애인 50% 할인<br>경로 무료", "어른 3,000원"), {
    discount: "장애인 50% 할인\n경로 무료",
    source: "discountinfo"
  });
  assert.deepEqual(extractDiscountInfo(null, "어른 3,000원, 장애인 1,000원 / 65세 이상 무료"), {
    discount: "장애인 1,000원\n65세 이상 무료",
    source: "usefee"
  });
  assert.deepEqual(extractDiscountInfo("", "어른 3,000원"), { discount: null, source: null });
});

test("부가정보 — 값이 없으면 null, 홈페이지는 공개 http(s) 링크만", () => {
  const info = buildPlaceExtraInfo({
    usefee: "무료",
    homepage: '<a href="https://www.daejeon.go.kr" target="_blank">대전시</a>',
    reservationurl: "https://www.daejeon.go.kr",
    chkbabycarriage: "가능",
    parking: "",
    modifiedtime: "20240512093000"
  });
  assert.equal(info.fee, "무료");
  assert.equal(info.homepage, "https://www.daejeon.go.kr/");
  assert.equal(info.reservationUrl, null);
  assert.equal(info.babyCarriage, "대여 가능");
  assert.equal(info.parking, null);
  assert.equal(info.discount, null);
  assert.equal(formatSourceDate(info.sourceModifiedAt), "2024.05.12");

  const empty = buildPlaceExtraInfo(null);
  assert.equal(empty.homepage, null);
  assert.equal(empty.fee, null);
});
