/// <reference types="node" />
/* Plan 71: the redesigned AgentDesk AI (staff Ask AI and the patient assistant). Static checks, like
the other assistant tests (no React renderer here):
- the new pieces use theme tokens only and honour Reduce Motion;
- the logo reuses the plan 47 asset, and the frozen ui/ AiLogo is untouched by it;
- the "Try asking" cards are generic and map to tools each surface really has;
- the shared pieces import no demo code, no network and no device storage. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { PATIENT_SUGGESTIONS } from "../src/features/patients/assistant/confirm.ts";
import { PATIENT_STARTERS, STAFF_STARTERS, startersFrom } from "../src/shared/assistant/starters.ts";
import { iconNames } from "../src/shared/icons/paths.ts";

const SRC = join(import.meta.dirname, "../src");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");
const VISUAL = "shared/assistant/visual";
const NEW_FILES = [
  "AiMark.tsx",
  "AiMark.web.tsx",
  "HeroAiLogo.tsx",
  "AssistantHeader.tsx",
  "AssistantWelcome.tsx",
  "StarterCards.tsx",
  "TypingIndicator.tsx",
  "Composer.tsx",
  "AssistantThread.tsx",
].map((f) => `${VISUAL}/${f}`);

describe("plan 71 visual pieces", () => {
  it("all exist", () => {
    const files = readdirSync(join(SRC, VISUAL));
    for (const f of NEW_FILES) assert.ok(files.includes(f.split("/").pop()!), f);
  });

  it("use theme tokens only: no hard-coded colours", () => {
    for (const f of [...NEW_FILES, "shared/assistant/starters.ts"]) assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/, f);
  });

  it("every looping or pressed animation checks Reduce Motion", () => {
    for (const f of NEW_FILES) {
      const src = read(f);
      if (/withRepeat|withSpring|withTiming|\.play\(|autoplay/.test(src)) assert.match(src, /useReducedMotion\(\)/, f);
    }
    // Loops are cancelled when the piece goes away.
    for (const f of [`${VISUAL}/HeroAiLogo.tsx`, `${VISUAL}/TypingIndicator.tsx`]) assert.match(read(f), /return \(\) => cancelAnimation\(/, f);
    // Entrances use presets that honour the system setting.
    assert.match(read(`${VISUAL}/StarterCards.tsx`), /\.reduceMotion\(ReduceMotion\.System\)/);
    assert.match(read(`${VISUAL}/AssistantThread.tsx`), /from "@\/shared\/components\/ui\/motion-presets"/);
  });

  it("the logos are existing artwork: BrandMark in the centre, the plan 47 white stars drawn in once and held", () => {
    for (const f of [`${VISUAL}/AiMark.tsx`, `${VISUAL}/AiMark.web.tsx`]) {
      const src = read(f);
      assert.match(src, /aiLogoSources\.onAccent/, f);
      assert.match(src, /AI_LOGO_STILL_FRAME/, f);
      assert.match(src, /loop=\{false\}/, f);
      assert.doesNotMatch(src, /require\(|\.json"/, `${f}: no other asset`);
    }
    assert.match(read(`${VISUAL}/HeroAiLogo.tsx`), /<AiMark px=\{mark\} \/>/);
    assert.match(read(`${VISUAL}/HeroAiLogo.tsx`), /<GradientFill \/>/);
    // 2026-12-14: the centre of an empty conversation shows the main AgentDesk logo (BrandMark, unchanged).
    assert.match(read(`${VISUAL}/HeroAiLogo.tsx`), /brand \? \(\s*<BrandMark size=\{disc\} \/>/);
    assert.match(read(`${VISUAL}/AssistantWelcome.tsx`), /<HeroAiLogo size=\{short \? "compact" : "hero"\} \/>/);
  });

  it("the composer keeps the limits, labels, placeholder and mic note", () => {
    const src = read(`${VISUAL}/Composer.tsx`);
    assert.match(src, /maxLength=\{PANEL_MESSAGE_MAX\}/);
    assert.match(src, /accessibilityLabel="Message AgentDesk AI"/);
    assert.match(src, /accessibilityLabel="Send"/);
    assert.match(src, /placeholder="Type in English, हिंदी or Hinglish"/);
    assert.match(src, /Voice input is not available yet\. Please type your request\./);
    assert.match(src, /multiline/);
    // Web: Enter sends, Shift+Enter keeps a new line; native: return sends. Never both on the web.
    assert.match(src, /key\.key === "Enter" && !key\.shiftKey/);
    assert.match(src, /onSubmitEditing=\{Platform\.OS === "web" \? undefined : send\}/);
  });

  it("import no demo code, no network and no device storage", () => {
    for (const f of [...NEW_FILES, "shared/assistant/starters.ts"]) {
      const src = read(f);
      assert.doesNotMatch(src, /\/demo\/|assistant\/engine|useStaffDemo|fixtures/, `${f}: demo`);
      assert.doesNotMatch(src, /authedRequest|fetch\(|\/api\//, `${f}: network`);
      assert.doesNotMatch(src, /AsyncStorage|SecureStore|localStorage|sessionStorage|expo-file-system|MMKV/, `${f}: storage`);
      assert.doesNotMatch(src, /console\./, `${f}: logging`);
    }
  });

  it("both panels use the shared pieces; the demo mount keeps its own suggestions", () => {
    for (const f of ["features/staff/components/assistant/AssistantPanel.tsx", "features/patients/assistant/PatientAssistantPanel.tsx"]) {
      const src = read(f);
      for (const piece of ["AssistantHeader", "AssistantThread", "AssistantWelcome", "Composer"]) assert.match(src, new RegExp(`<${piece}\\b`), `${f}: ${piece}`);
      assert.match(src, /max-w-\[760px\]/, f);
    }
    assert.doesNotMatch(read("features/staff/assistant/DemoAssistantMount.tsx"), /STARTERS|shared\/assistant\/starters/);
    assert.match(read("features/staff/assistant/live/useLiveAssistant.ts"), /starters: STAFF_STARTERS/);
    assert.match(read("features/patients/assistant/usePatientAssistant.ts"), /starters: PATIENT_STARTERS/);
  });
});

describe("plan 71 starter cards", () => {
  const all = [...STAFF_STARTERS, ...PATIENT_STARTERS];

  it("name no person, and use icons that exist", () => {
    for (const s of all) {
      assert.doesNotMatch(`${s.title} ${s.prompt}`, /Dr\.? [A-Z]|\b[A-Z][a-z]+ [A-Z][a-z]+\b/, s.title);
      assert.ok(iconNames.includes(s.icon), s.icon);
    }
  });

  it("promise nothing the server has no tool for (no history, diagnosis or records)", () => {
    for (const s of all) assert.doesNotMatch(`${s.title} ${s.prompt}`, /histor|diagnos|prescri|medical|record|insight|note/i, s.title);
  });

  it("patients get no front-desk tools: no other patient, no clinic summary", () => {
    for (const s of PATIENT_STARTERS) assert.doesNotMatch(`${s.title} ${s.prompt}`, /patient|summar|clinic/i, s.title);
  });

  it("the patient cards send exactly the fixed suggestions", () => {
    assert.deepEqual(PATIENT_STARTERS.map((s) => s.prompt), [...PATIENT_SUGGESTIONS]);
  });

  it("five staff cards, four patient cards", () => {
    assert.equal(STAFF_STARTERS.length, 5);
    assert.equal(PATIENT_STARTERS.length, 4);
  });

  it("plain suggestions (the demo engine's) become cards titled with the line", () => {
    assert.deepEqual(startersFrom(undefined, ["Move Asha's visit"]), [{ icon: "chat", title: "Move Asha's visit", prompt: "Move Asha's visit" }]);
    assert.equal(startersFrom(STAFF_STARTERS, ["x"]), STAFF_STARTERS);
    assert.deepEqual(startersFrom([], []), []);
  });
});
