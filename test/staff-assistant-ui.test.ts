/// <reference types="node" />
/* AgentDesk AI preview (plan 36d), milestone 4: the full-screen layer and animated backdrop, and
static checks that the assistant stays isolated (demo-guarded, no fixtures, no API, no device
storage, no logging). */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

const SRC_DIR = join(import.meta.dirname, "../src");
const source = (f: string) => readFileSync(join(SRC_DIR, f), "utf8");

describe("full-screen assistant layer", () => {
  const mount = source("features/staff/assistant/AssistantMount.tsx");
  // Plan 70g: the backdrop and the gradient moved to shared/assistant/visual (the staff paths re-export them).
  const backdrop = source("shared/assistant/visual/AssistantBackdrop.tsx");
  const panel = source("features/staff/components/assistant/AssistantPanel.tsx");

  it("always opens as one full-screen Modal (no docked, slide-over or sheet variants)", () => {
    assert.match(mount, /<Modal visible=\{shown\} transparent animationType="none" statusBarTranslucent onRequestClose=\{onClose\}>/);
    assert.doesNotMatch(mount, /placement|slideover|docked/i);
    assert.ok(!existsSync(join(SRC_DIR, "features/staff/assistant/placement.ts")));
  });

  it("keeps the Modal until the closing animation has finished", () => {
    assert.match(mount, /withTiming\(0,[\s\S]*\(finished\) => \{\s*if \(finished\) scheduleOnRN\(setShown, false\);/);
    assert.match(mount, /useReducedMotion\(\)/);
  });

  it("keeps keyboard handling, safe areas, accessibility, Escape and Android back", () => {
    assert.match(mount, /KeyboardAvoidingView/);
    assert.match(mount, /pb-safe pt-safe/);
    assert.match(mount, /accessibilityViewIsModal role="dialog" aria-modal aria-label="AgentDesk AI"/);
    // Escape on the web comes from react-native-web's Modal, which calls onRequestClose.
    // Plan 76: resolve the package wherever npm installed it (no root workspace any more).
    const webModal = readFileSync(createRequire(import.meta.url).resolve("react-native-web/dist/exports/Modal/ModalContent.js"), "utf8");
    assert.match(webModal, /e\.key === 'Escape'[\s\S]*onRequestClose\(\)/);
    assert.match(mount, /onRequestClose=\{onClose\}/);
  });

  it("centres the conversation at 760 px at most", () => {
    assert.match(panel, /max-w-\[760px\]/);
  });

  it("keeps the header's Sample data badge on one line on phones (D1)", () => {
    // The badge's wrapper must not shrink (it wrapped onto two lines at 390 px when it was flex-1).
    // Plan 70e: the label comes from the mount; the demo mount passes "Sample data".
    // Plan 71: the header is the shared AssistantHeader; the panel passes the mount's badge.
    const header = source("shared/assistant/visual/AssistantHeader.tsx");
    assert.match(header, /<View className="shrink-0 flex-row">\s*<Badge label=\{badge\} tone="info" \/>/);
    assert.match(panel, /<AssistantHeader badge=\{notice\.badge\}/);
    assert.match(source("features/staff/assistant/DemoAssistantMount.tsx"), /badge: "Sample data"/);
    // 2026-12-14: the named bar (title, "Assistant", "Available") was removed at the user's request.
    assert.doesNotMatch(header, />\s*(AgentDesk AI|Assistant|Available)\s*<|<SparkleBadge/);
  });

  it("the backdrop uses theme tokens only, stops for Reduce Motion and cancels its loops", () => {
    assert.doesNotMatch(backdrop, /#[0-9a-fA-F]{3,8}\b|rgba?\(/, "no hard-coded colours");
    assert.match(backdrop, /useThemeColor\(glow\.token\)/);
    assert.match(backdrop, /useReducedMotion\(\)/);
    assert.match(backdrop, /return \(\) => cancelAnimation\(t\)/);
    assert.match(backdrop, /aria-hidden/);
    const tokens = [...backdrop.matchAll(/token: "([a-z-]+)"/g)].map((m) => m[1]);
    assert.ok(tokens.length >= 6, "light and dark glow lists");
    const known = new Set(["hero-from", "hero-to", "accent-soft", "info", "glass-glow-warm", "glass-glow-cool", "brand-glow"]);
    for (const t of tokens) assert.ok(known.has(t!), `unexpected token ${t}`);
  });

  it("the backdrop is mounted only inside the open layer", () => {
    const users = ["features/staff/assistant/AssistantMount.tsx"].filter((f) => /<AssistantBackdrop \/>/.test(source(f)));
    assert.deepEqual(users, ["features/staff/assistant/AssistantMount.tsx"]);
  });
});

describe("Ask AI launcher gradient (plan 37)", () => {
  const gradient = source("shared/assistant/visual/AssistantGradient.tsx");
  const pill = source("features/staff/components/assistant/LauncherPill.tsx");
  const mount = source("features/staff/assistant/AssistantMount.tsx");
  const panel = source("features/staff/components/assistant/AssistantPanel.tsx");

  it("uses only the approved existing tokens, no hard-coded colours", () => {
    for (const src of [gradient, pill]) assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    const tokens = [...gradient.matchAll(/useThemeColor\("([a-z-]+)"\)/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(tokens)].sort(), ["accent", "glass-glow-cool", "glass-glow-warm"]);
    assert.match(gradient, /stopColor=\{from\}[\s\S]*stopColor=\{mid\}[\s\S]*stopColor=\{to\}/, "blue → blue-indigo → indigo");
  });

  it("the shell's open state is the only source of truth, and the change animates", () => {
    assert.match(mount, /<LauncherPill open=\{open\} compact=\{compact\} onPress=\{onPress\} \/>/);
    assert.doesNotMatch(pill, /useState/, "no duplicate open state");
    assert.match(pill, /withTiming\(open \? 1 : 0, \{ duration: reduceMotion \? 0 : motion\.normal/);
    assert.match(pill, /if \(!reduceMotion\) pressed\.value = withTiming/);
  });

  it("keeps the labels, expanded state, size and focus ring", () => {
    // The shell's labels are the default; plan 39e lets the doctor's Patients list pass "Ask AI about <name>".
    assert.match(pill, /accessibilityLabel=\{accessibilityLabel \?\? \(open \? "Close AgentDesk AI" : "Ask AgentDesk AI"\)\}/);
    assert.match(pill, /accessibilityState=\{\{ expanded: open \}\}/);
    assert.match(pill, /compact \? "size-9 web:hover:bg-surface-secondary" : "h-9 gap-1\.5 border border-border px-4"/);
    assert.match(pill, /web:hover:opacity-90 active:opacity-85/);
    assert.match(pill, /web:focus-visible:outline-accent/);
  });

  it("the assistant keeps Close without the named top bar", () => {
    // 2026-12-14: the top bar with the badge was removed at the user's request; the centred hero logo
    // (the same gradient disc, scaled up) is the assistant's mark now. Close stays.
    const header = source("shared/assistant/visual/AssistantHeader.tsx");
    assert.match(header, /accessibilityLabel="Close AgentDesk AI"/);
    // 2026-12-14: New conversation (refresh) removed at the user's request.
    assert.doesNotMatch(header, /Start a new conversation|name="refresh"/);
    assert.match(panel, /<AssistantHeader /);
  });
});

describe("assistant isolation", () => {
  const SRC = join(import.meta.dirname, "../src");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [relative(SRC, p)] : [];
    });
  const files = walk(SRC);
  const read = (f: string) => readFileSync(join(SRC, f), "utf8");
  const assistantFiles = files.filter((f) => f.startsWith("features/staff/assistant/") || f.startsWith("features/staff/components/assistant/"));

  it("has the expected files", () => {
    for (const f of ["engine.ts", "lexicon.ts", "match.ts", "normalize.ts", "parse.ts", "phonetic.ts", "replies.ts", "useAssistantSession.ts", "AssistantMount.tsx"]) {
      assert.ok(assistantFiles.includes(`features/staff/assistant/${f}`), f);
    }
  });

  it("uses no fixtures, API client, device storage, network or console", () => {
    for (const f of assistantFiles) {
      const src = read(f);
      assert.doesNotMatch(src, /fixtures/, `${f}: fixtures`);
      // Plan 70e: only the live assistant talks to the server, and only through live/api.ts (authedRequest).
      if (f === "features/staff/assistant/live/api.ts") assert.match(src, /authedRequest/);
      // Type-only imports are erased at build time (the shared card types live in api/ai-types.ts).
      else assert.doesNotMatch(src.replace(/^(import|export) type .*$/gm, ""), /\/api\/|apiFetch|fetch\(|axios|supabase|cohere/i, `${f}: network`);
      assert.doesNotMatch(src, /AsyncStorage|SecureStore|localStorage|sessionStorage|expo-file-system|MMKV/, `${f}: device storage`);
      assert.doesNotMatch(src, /console\./, `${f}: logging`);
    }
  });

  it("only StaffShell loads the assistant, through the literal demo guard", () => {
    const outside = files.filter(
      (f) =>
        !f.startsWith("features/staff/assistant/") &&
        !f.startsWith("features/staff/components/assistant/") &&
        /staff\/assistant\/|\.\.\/assistant\/|components\/assistant\//.test(read(f)),
    );
    // Plan 39e: the doctor's patient screen reuses only the Ask AI pill (visuals: theme, SVG, animation;
    // no demo store or assistant engine). Any other assistant import there still fails.
    // The doctor's Patients list has the same per-row pill (39e follow-up).
    const DOCTOR_PILL_USERS = [
      "features/staff/components/doctor/patients/DoctorPatientScreen.tsx",
      "features/staff/components/doctor/patients/DoctorPatientsScreen.tsx",
      "features/staff/components/doctor/patients/SamplePatientScreen.tsx",
    ];
    for (const f of DOCTOR_PILL_USERS) {
      assert.deepEqual(read(f).match(/from "[^"]*assistant\/[^"]*"/g) ?? [], ['from "../../assistant/LauncherPill"'], f);
    }
    assert.deepEqual(
      outside.filter((f) => !DOCTOR_PILL_USERS.includes(f)),
      ["features/staff/components/shell/StaffShell.tsx"],
    );
    for (const f of ["features/staff/components/assistant/LauncherPill.tsx", "shared/assistant/visual/AssistantGradient.tsx", "shared/assistant/visual/AssistantBackdrop.tsx"]) {
      assert.doesNotMatch(read(f), /demo|engine|seed|sample/i, `${f} stays visual only`);
    }
    const shell = read("features/staff/components/shell/StaffShell.tsx");
    assert.doesNotMatch(shell, /^import[^;]*assistant\//m, "no static import of assistant code");
    assert.match(
      shell,
      /= *\n? *__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\s*\?[^:]{0,120}require\("\.\.\/\.\.\/assistant\/DemoAssistantMount"\)/,
      "the require sits inside the literal guard",
    );
    // Plan 70e (Q4): the live mount sits behind the literal app switch, and never in demo mode.
    assert.match(
      shell,
      /process\.env\.EXPO_PUBLIC_AI_ASSISTANT === "1" && !\(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\)\s*\?[^:]{0,120}require\("\.\.\/\.\.\/assistant\/LiveAssistantMount"\)/,
      "the live require sits inside the literal switch",
    );
  });

  it("panel components are used only by the assistant mount", () => {
    const users = files.filter((f) => /components\/assistant\//.test(read(f)) && !f.startsWith("features/staff/components/assistant/"));
    assert.deepEqual(users, ["features/staff/assistant/AssistantMount.tsx"]);
  });

  it("the assistant never imports the sample seed or the patient workspace screens", () => {
    for (const f of assistantFiles) {
      const src = read(f);
      assert.doesNotMatch(src, /demo\/seed/, f);
      assert.doesNotMatch(src, /patients\/components|app\/patient/, f);
    }
  });
});
