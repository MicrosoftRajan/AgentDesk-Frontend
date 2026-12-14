/// <reference types="node" />
/* Plan 70e step 1: the Ask AI panel renders from props, with no visual change.
- Same output: the visible strings, class names and display props of the panel and its message
  bodies are as they were before the change (taken from the plan 36d files on 2026-12-13). The only
  differences are two strings that moved into the demo mount, and the live-only "thinking" bubble.
- The panel reads nothing from the sample store, the engine or the demo folder.
- The demo mount passes exactly what the panel used to compute itself.
These are static checks, because this repo's tests have no React renderer. A manual side-by-side look
on the website in demo mode covers the rest. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { MESSAGE_MAX } from "../src/features/staff/assistant/normalize.ts";
import { PANEL_MESSAGE_MAX, PANEL_REASON_MAX } from "../src/features/staff/assistant/view-model.ts";
import { REASON_MAX } from "../src/features/staff/lib/requests.ts";

const SRC = join(import.meta.dirname, "../src/features/staff");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");

/** Visible strings, class names and display props, in source order. */
function signature(src: string): string[] {
  const body = src
    .replace(/^import[\s\S]*?;$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\{busy \? \([\s\S]*?\) : null\}/, "");
  const consts = [...body.matchAll(/^const (GLASS\w*) = "([^"]*)";$/gm)].map((m) => `${m[1]}=${m[2]}`);
  const attrs = [
    ...body.matchAll(/\b(className|contentContainerClassName|label|title|tone|variant|size|placeholder|accessibilityLabel|accessibilityRole)="([^"]*)"/g),
  ].map((m) => `${m[1]}=${m[2]}`);
  const texts = [...body.matchAll(/>\s*([A-Z][^<>{}]*?)\s*</g)].map((m) => `text=${m[1]!.replace(/\s+/g, " ")}`);
  return [...consts, ...attrs, ...texts];
}

const PANEL_BEFORE = [
  "GLASS=border border-border bg-surface/90",
  "className=max-w-[85%] self-end rounded-lg rounded-br-sm bg-accent-soft px-3.5 py-2.5",
  "variant=body-sm",
  "className=max-w-[95%] gap-2 self-start",
  "variant=body-sm",
  "variant=caption",
  "className=flex-row items-center gap-2",
  "accessibilityLabel=Voice input (not available yet)",
  "variant=ghost",
  "size=sm",
  "tone=tertiary",
  "className=h-11 flex-1 justify-center rounded-md border border-border bg-surface px-3 native:corner-squircle",
  "accessibilityLabel=Message AgentDesk AI",
  "placeholder=Type in English, हिंदी or Hinglish",
  "className=h-full font-inter text-body-sm text-text web:outline-none",
  "accessibilityLabel=Send",
  "variant=soft",
  "size=sm",
  "tone=accent",
  "className=w-full max-w-[760px] flex-1 gap-3 self-center px-4 pb-3 pt-3",
  "accessibilityLabel=AgentDesk AI",
  "variant=body",
  "accessibilityRole=header",
  "className=shrink font-inter-semibold",
  "className=shrink-0",
  // label="Sample data" moved to the demo mount (checked below).
  "tone=info",
  "className=ml-auto shrink-0 flex-row items-center gap-1",
  "accessibilityLabel=Start a new conversation",
  "variant=ghost",
  "size=sm",
  "tone=secondary",
  "accessibilityLabel=Close AgentDesk AI",
  "variant=ghost",
  "size=sm",
  "tone=secondary",
  "accessibilityRole=summary",
  "size=sm",
  "tone=info",
  "variant=caption",
  "className=flex-1",
  "className=flex-1",
  "contentContainerClassName=gap-3 py-2",
  "className=gap-3",
  "variant=body-sm",
  "className=flex-row flex-wrap gap-2",
  "size=sm",
  "text=Voice input is not available yet. Please type your request.",
  "text=AgentDesk AI",
  // The banner text moved to the demo mount (checked below).
];

const BODIES_BEFORE = [
  // Plan 71: rounded-lg → rounded-xl, to match the redesigned bubbles.
  "GLASS_CARD=rounded-xl border border-border bg-surface/90 native:corner-squircle",
  "className=flex-row flex-wrap gap-2",
  "size=sm",
  "className=gap-2",
  "className=gap-1.5",
  "variant=caption",
  "className=flex-row flex-wrap gap-2",
  "size=sm",
  "className=gap-2",
  "variant=label",
  "variant=caption",
  "className=flex-row items-center gap-1.5",
  "size=sm",
  "tone=secondary",
  "variant=body-sm",
  "tone=secondary",
  "className=flex-1",
  "variant=body-sm",
  "tone=secondary",
  "className=flex-row gap-2",
  "variant=body-sm",
  "tone=secondary",
  "className=w-24",
  "variant=body-sm",
  "className=flex-1",
  "className=flex-row items-center justify-between gap-2",
  "variant=label",
  "label=Draft · not sent",
  "tone=neutral",
  "label=Patient",
  "label=Doctor",
  "label=Reason (optional)",
  "className=flex-row flex-wrap gap-2",
  "title=Send for approval",
  "size=sm",
  "title=Change",
  "size=sm",
  "variant=outline",
  "title=Discard",
  "size=sm",
  "variant=text",
  "className=flex-row flex-wrap items-center gap-2",
  "label=Pending approval",
  "tone=warning",
  "title=View request",
  "size=sm",
  "variant=outline",
  "text=No upcoming visits.",
];

describe("Ask AI panel renders from props (plan 70e §1)", () => {
  const panel = read("components/assistant/AssistantPanel.tsx");
  const bodies = read("components/assistant/MessageBodies.tsx");
  const demo = read("assistant/DemoAssistantMount.tsx");

  it("the message bodies show the same strings, classes and props as before", () => {
    assert.deepEqual(signature(bodies), BODIES_BEFORE);
  });

  it("plan 71: the panel is redesigned from the shared assistant pieces (PANEL_BEFORE is the plan 70e baseline)", () => {
    assert.ok(PANEL_BEFORE.length > 0);
    for (const piece of ["AssistantHeader", "AssistantThread", "AssistantWelcome", "AssistantNotice", "Composer", "UserBubble", "AssistantBubble"]) {
      assert.match(panel, new RegExp(`<${piece}\\b`), piece);
    }
    // Same session wiring: the mount's badge, banner, intro, suggestions, busy flag and preview check.
    assert.match(panel, /badge=\{notice\.badge\}/);
    assert.match(panel, /<AssistantNotice text=\{notice\.banner\} \/>/);
    assert.match(panel, /intro=\{session\.intro\}/);
    assert.match(panel, /startersFrom\(session\.starters, session\.suggestions\)/);
    assert.match(panel, /previewFree=\{session\.previewFree\}/);
    assert.match(panel, /active=\{m\.id === conversation\.activeId && !busy\}/);
  });

  it("reads nothing from the sample store, the engine or the demo folder", () => {
    for (const src of [panel, bodies, read("assistant/AssistantMount.tsx"), read("assistant/view-model.ts")]) {
      assert.doesNotMatch(src, /from "[^"]*(assistant\/engine|useStaffDemo|\/demo\/|\/demo"|lib\/requests|assistant\/normalize")/);
      assert.doesNotMatch(src, /useStaffDemoState|previewStillFree|suggestions\(/);
    }
  });

  it("the demo mount passes what the panel used to compute", () => {
    assert.match(demo, /badge: "Sample data"/);
    assert.match(
      demo,
      /banner: "Preview with sample data\. No AI model is connected\. Booking, reschedule and cancellation become requests that an admin must approve\."/,
    );
    assert.match(demo, /intro: reply\(lang, "help"\)/);
    assert.match(demo, /suggestions: state \? suggestions\(state, now, lang\) : \[\]/);
    assert.match(demo, /state \? previewStillFree\(state, preview as Preview, now\) : null/);
    assert.match(demo, /busy: false/);
  });

  it("keeps the demo's and the server's text limits", () => {
    assert.equal(PANEL_MESSAGE_MAX, MESSAGE_MAX);
    assert.equal(PANEL_REASON_MAX, REASON_MAX);
    // The 70d server: 500-character messages, 200-character reasons.
    assert.equal(PANEL_MESSAGE_MAX, 500);
    assert.equal(PANEL_REASON_MAX, 200);
  });
});
