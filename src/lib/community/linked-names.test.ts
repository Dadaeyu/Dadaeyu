import assert from "node:assert/strict";
import test from "node:test";
import { linkedNamesOf, uniqueLinkedIds } from "./linked-names.ts";

test("uniqueLinkedIds dedupes ids and skips empty values", () => {
  assert.deepEqual(
    uniqueLinkedIds([
      { content_id: "123", course_id: 5 },
      { content_id: 123, course_id: 5 },
      { content_id: " ", course_id: null },
      { content_id: null }
    ]),
    { contentIds: ["123"], courseIds: [5] }
  );
});

test("linkedNamesOf maps known ids and returns null for unknown/private", () => {
  const places = new Map([
    ["123", { name: "한밭수목원", image: "https://img/1.jpg" }],
    ["456", { name: "성심당", image: "" }]
  ]);
  const courses = new Map([[5, "대전 무장애 산책"]]);
  assert.deepEqual(linkedNamesOf({ content_id: "123", course_id: 5 }, places, courses), {
    place_name: "한밭수목원",
    place_image: "https://img/1.jpg",
    course_nm: "대전 무장애 산책"
  });
  assert.deepEqual(linkedNamesOf({ content_id: "456" }, places, courses), {
    place_name: "성심당",
    place_image: null,
    course_nm: null
  });
  assert.deepEqual(linkedNamesOf({ content_id: "999", course_id: 7 }, places, courses), {
    place_name: null,
    place_image: null,
    course_nm: null
  });
  assert.deepEqual(linkedNamesOf({}, places, courses), {
    place_name: null,
    place_image: null,
    course_nm: null
  });
});
