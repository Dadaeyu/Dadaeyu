import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const source = readFileSync(new URL("./HomeHero.tsx", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }
}).outputText;
const exports: Record<string, unknown> = {};
new Function("require", "exports", compiled)((specifier: string) => {
  if (specifier === "@/features/home/homeData") return require("./homeData.ts");
  if (specifier === "@/components/ui/SymbolIcon") return { SymbolIcon: () => null };
  if (specifier === "@/components/ui/Mascot") return { Mascot: () => null };
  if (specifier === "@/lib/haptics") return { haptic() {} };
  if (specifier === "@/features/home/HomeWeatherNotice") return { HomeWeatherChip: () => null };
  if (specifier === "@/features/home/useHomeClock") {
    return { useHomeNow: () => null, getHomeGreeting: () => "안녕하세요" };
  }
  if (specifier === "next/link") {
    return {
      __esModule: true,
      default: ({ children, ...props }: Record<string, unknown>) =>
        React.createElement("a", props, children)
    };
  }
  return require(specifier);
}, exports);

function renderNeeds(
  loading: boolean,
  selectedNeedIds: string[] = [],
  { user = null, savedNeedIds = [] }: { user?: { id: string } | null; savedNeedIds?: string[] } = {}
) {
  const html = renderToStaticMarkup(
    React.createElement(exports.HomeNeedsPicker, {
      easyMode: false,
      experience: {
        auth: { loading, user },
        savedNeedIds,
        selectedNeedIds,
        toggleNeed() {},
        clearNeeds() {}
      }
    })
  );
  return new JSDOM(html).window.document;
}

test("auth loading preserves the final help form and disables its controls", () => {
  const pending = renderNeeds(true);
  const ready = renderNeeds(false);
  const controlNames = (doc: Document) =>
    Array.from(doc.querySelectorAll("button, input")).map(
      (node) =>
        node.getAttribute("aria-label") || node.textContent?.trim() || node.getAttribute("type")
    );
  assert.ok(ready.querySelectorAll("button, input").length >= 6);
  assert.deepEqual(controlNames(pending), controlNames(ready));
  assert.equal(pending.querySelectorAll("button:not(:disabled), input:not(:disabled)").length, 0);
  assert.equal(pending.querySelector("#home-needs")?.getAttribute("aria-busy"), "true");
  assert.equal(
    pending.querySelector("#needs-title")?.textContent,
    ready.querySelector("#needs-title")?.textContent
  );
});

test("saved help preferences collapse into condition chips with a change control", () => {
  const pending = renderNeeds(true);
  const saved = renderNeeds(false, ["step_free"], {
    user: { id: "u1" },
    savedNeedIds: ["step_free"]
  });
  const buttonTexts = (doc: Document) =>
    Array.from(doc.querySelectorAll("button")).map((node) => node.textContent?.trim());
  // 로그인 확인 중에는 첫 방문 카드를 비활성으로 유지하고 초기화 버튼을 새로 띄우지 않는다.
  assert.equal(buttonTexts(pending).includes("선택 초기화"), false);
  assert.equal(saved.querySelector("#needs-title")?.textContent, "저장된 내 이동 조건");
  const change = saved.querySelector('button[aria-label="이동 조건 변경"]');
  assert.ok(change);
  assert.equal(change.getAttribute("aria-expanded"), "false");
  assert.match(
    saved.querySelector('[aria-label="적용 중인 조건"]')?.textContent ?? "",
    /계단 없는 이동/u
  );
  assert.equal(saved.querySelectorAll("button[aria-pressed]").length, 0);
});

test("guest without conditions sees the mascot onboarding card with a login link", () => {
  const guest = renderNeeds(false);
  assert.equal(
    guest.querySelector("#needs-title")?.textContent,
    "다유와 함께 내 이동 조건을 정해 볼까요?"
  );
  assert.ok(guest.querySelector('a[href="/login?next=%2F"]'));
  assert.equal(guest.querySelectorAll("button[aria-pressed]").length, 6);
});
