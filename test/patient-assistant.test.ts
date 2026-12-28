/// <reference types="node" />
/* Plan 70g: the live patient assistant.
- The shared session in "confirm" mode: Confirm opens the manual flow's own step and nothing else;
  a closed step changes nothing; a saved change calls /committed once, and only the server's reply
  speaks about the record (a mismatch says just "check Appointments").
- The pure helpers: what Confirm opens, and when the live screen shows.
- The route: today's "coming soon" screen unless the literal switch is on, never in demo mode.
- Bundle separation, device storage and logs.
Static checks stand in for rendering, because this repo's tests have no React renderer. */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, it } from "node:test";

import { patientAiAvailable } from "../src/features/patients/assistant/availability.ts";
import { confirmPlan, PATIENT_SUGGESTIONS } from "../src/features/patients/assistant/confirm.ts";
import { createAssistantSession } from "../src/shared/assistant/live/session.ts";
import { LIVE_TEXT, PATIENT_NOTICE } from "../src/shared/assistant/live/texts.ts";
import type { ConversationApi, MessageBody, ServerDraft, ServerReply } from "../src/shared/assistant/live/types.ts";

const DOCTOR = { id: "d-1", name: "Anita Rao", specialization: "Cardiology" };
const BOOK: ServerDraft = { action: "book", doctor: DOCTOR, date: "2026-11-27", startTime: "11:00" };
const draftReply = (draft: ServerDraft = BOOK): ServerReply => ({ kind: "draft", language: "en", message: "Please check: … Nothing changes until you tap Confirm.", draft });
const COMMITTED: ServerReply = { kind: "answer", language: "en", message: "Done. Your appointment with Anita Rao on Fri, 27 Nov at 11:00 is saved." };

function harness(opts: { committed?: (id: string, body: { version: number; appointmentId: string }) => Promise<{ reply: ServerReply; version: number }> } = {}) {
  const calls: [string, unknown][] = [];
  let version = 0;
  const replies: ServerReply[] = [];
  const api: ConversationApi = {
    create: async () => (calls.push(["create", null]), { id: "c-1", version: 0, step: "idle", expiresAt: "x" }),
    get: async (id) => (calls.push(["get", id]), { id, version, step: "idle", expiresAt: "x", reply: null }),
    send: async (id, body: MessageBody) => {
      calls.push(["send", body]);
      version += 1;
      return { reply: replies.shift() ?? draftReply(), version };
    },
    end: async (id) => void calls.push(["end", id]),
  };
  const committed =
    opts.committed ??
    (async (id: string, body: { version: number; appointmentId: string }) => {
      calls.push(["committed", { id, ...body }]);
      version += 1;
      return { reply: COMMITTED, version };
    });
  let n = 0;
  const s = createAssistantSession({ api, submit: { kind: "confirm", committed }, newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const last = () => s.getSnapshot().conversation.messages.at(-1)!;
  return { s, calls, replies, settle, last, setVersion: (v: number) => (version = v) };
}

describe("patient session (confirm mode)", () => {
  it("a draft without a token is confirmable; Confirm opens the step and freezes the conversation", async () => {
    const h = harness();
    h.s.dispatch({ type: "text", text: "book Dr Rao tomorrow at 11" });
    await h.settle();
    const draft = h.last();
    assert.equal(draft.body.type, "preview");
    assert.equal(h.s.getSnapshot().conversation.activeId, draft.id);

    h.s.dispatch({ type: "submit", messageId: draft.id });
    const snap = h.s.getSnapshot();
    assert.deepEqual(snap.confirming, { messageId: draft.id, draft: BOOK });
    assert.equal(snap.conversation.activeId, null);
    assert.deepEqual(h.calls.map((c) => c[0]), ["create", "send"], "Confirm itself calls nothing");

    // While the step is open, typing, discarding and editing do nothing.
    const count = snap.conversation.messages.length;
    h.s.dispatch({ type: "text", text: "something else" });
    h.s.dispatch({ type: "discard", messageId: draft.id });
    await h.settle();
    assert.equal(h.s.getSnapshot().conversation.messages.length, count);
  });

  it("closing the step without saving changes nothing; the draft can be confirmed again", async () => {
    const h = harness();
    h.s.dispatch({ type: "text", text: "book" });
    await h.settle();
    const id = h.last().id;
    h.s.dispatch({ type: "submit", messageId: id });
    h.s.confirmClosed();
    assert.equal(h.s.getSnapshot().confirming, null);
    assert.equal(h.s.getSnapshot().conversation.activeId, id);
    assert.ok(!h.calls.some((c) => c[0] === "committed"));
    h.s.dispatch({ type: "submit", messageId: id });
    assert.equal(h.s.getSnapshot().confirming?.messageId, id);
  });

  it("after the appointment API saved it: /committed once with the version and the saved id, then the server's reply", async () => {
    const h = harness();
    h.s.dispatch({ type: "text", text: "book" });
    await h.settle();
    const id = h.last().id;
    h.s.dispatch({ type: "submit", messageId: id });
    h.s.confirmDone("appt-9");
    h.s.confirmDone("appt-9");
    await h.settle();
    assert.deepEqual(
      h.calls.filter((c) => c[0] === "committed"),
      [["committed", { id: "c-1", version: 1, appointmentId: "appt-9" }]],
    );
    assert.deepEqual(h.last().body, { type: "text", text: COMMITTED.message });
    assert.equal(h.s.getSnapshot().confirming, null);
    assert.equal(h.s.getSnapshot().busy, false);
    // The old draft is spent.
    h.s.dispatch({ type: "submit", messageId: id });
    assert.equal(h.s.getSnapshot().confirming, null);
  });

  it("a mismatch (409) or a lost connection says only 'check Appointments', never a failure; the next send re-reads the version", async () => {
    for (const failure of [{ status: 409, code: "COMMIT_MISMATCH", message: "x" }, { status: 0, code: "NETWORK", message: "x" }]) {
      const h = harness({
        committed: async () => {
          throw failure;
        },
      });
      h.s.dispatch({ type: "text", text: "book" });
      await h.settle();
      h.s.dispatch({ type: "submit", messageId: h.last().id });
      h.s.confirmDone("appt-9");
      await h.settle();
      assert.deepEqual(h.last().body, { type: "text", text: LIVE_TEXT.checkAppointments.en });
      h.setVersion(5);
      h.s.dispatch({ type: "text", text: "hello" });
      await h.settle();
      const sends = h.calls.filter((c) => c[0] === "send");
      assert.equal((sends.at(-1)![1] as MessageBody).version, 5);
      assert.ok(h.calls.some((c) => c[0] === "get"));
    }
  });

  it("confirmDone without an open step does nothing", async () => {
    const h = harness();
    h.s.confirmDone("appt-9");
    await h.settle();
    assert.ok(!h.calls.some((c) => c[0] === "committed"));
  });

  it("clear and dispose drop the open step and the drafts", async () => {
    const h = harness();
    h.s.dispatch({ type: "text", text: "book" });
    await h.settle();
    h.s.dispatch({ type: "submit", messageId: h.last().id });
    h.s.dispatch({ type: "clear" });
    assert.equal(h.s.getSnapshot().confirming, null);
    assert.deepEqual(h.s.getSnapshot().conversation.messages, []);
    h.s.confirmDone("appt-9");
    await h.settle();
    assert.ok(!h.calls.some((c) => c[0] === "committed"));
  });
});

describe("what Confirm opens", () => {
  it("book → the confirm sheet; move → the sheet in reschedule mode; cancel → the cancel dialog", () => {
    assert.deepEqual(confirmPlan(BOOK), { mode: "book", doctorId: "d-1", doctor: { fullName: "Anita Rao", specialization: "Cardiology" }, date: "2026-11-27", startTime: "11:00" });
    assert.deepEqual(confirmPlan({ ...BOOK, action: "reschedule", appointmentId: "a-1" }), {
      mode: "reschedule",
      appointmentId: "a-1",
      doctor: { fullName: "Anita Rao", specialization: "Cardiology" },
      date: "2026-11-27",
      startTime: "11:00",
    });
    assert.deepEqual(confirmPlan({ ...BOOK, action: "cancel", appointmentId: "a-1" }), { mode: "cancel", appointmentId: "a-1" });
    assert.equal(confirmPlan({ ...BOOK, action: "cancel" }), null);
    assert.equal(confirmPlan({ ...BOOK, action: "reschedule" }), null);
  });

  it("the example chips name no one, and the patient texts never claim a change", () => {
    for (const s of PATIENT_SUGGESTIONS) assert.doesNotMatch(s, /Dr\.? [A-Z]|[A-Z][a-z]+ [A-Z][a-z]+/);
    const lines = [...Object.values(LIVE_TEXT.patientIntro), ...Object.values(LIVE_TEXT.checkAppointments), PATIENT_NOTICE.banner];
    for (const t of lines) assert.doesNotMatch(t, /\b(booked|cancelled|moved|saved|done)\b|ho gaya|हो गया|admin|approv/i, t);
  });
});

describe("when the live screen shows", () => {
  it("needs the app switch and the server's patient flag, and doesn't depend on the staff assistant", () => {
    const ok = { available: true, patient: true };
    assert.equal(patientAiAvailable({ switchOn: true, status: ok }), true);
    assert.equal(patientAiAvailable({ switchOn: false, status: ok }), false);
    assert.equal(patientAiAvailable({ switchOn: true, status: null }), false);
    assert.equal(patientAiAvailable({ switchOn: true, status: { patient: false } }), false);
    /* The server already leaves the flag off while the patient's own model is down (plan 98). */
    const staffDown = { available: false, patient: true };
    assert.equal(patientAiAvailable({ switchOn: true, status: staffDown }), true);
    const olderServer = { available: true };
    assert.equal(patientAiAvailable({ switchOn: true, status: olderServer as { patient?: boolean } }), false, "an older server without the flag");
  });

  it("the route keeps today's screen and loads the live one only behind the literal switch, never in demo mode", () => {
    const route = readFileSync(join(import.meta.dirname, "../src/app/patient/assistant.tsx"), "utf8");
    assert.match(route, /stage="soon"/);
    assert.match(
      route,
      /process\.env\.EXPO_PUBLIC_PATIENT_AI === "1" && !\(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\)\s*\?[^:]{0,120}require\("@\/features\/patients\/assistant\/LivePatientAssistant"\)/,
    );
    assert.doesNotMatch(route, /^import[^;]*assistant\//m, "no static import of assistant code");
    assert.match(route, /fallback=\{soon\}/, "the server can still say no");
  });
});

/* ---- Bundle separation, device storage and logs ------------------------------------------------- */

const SRC = resolve(import.meta.dirname, "../src");
const PATIENT_AI = join(SRC, "features/patients/assistant");

/** Files a file imports statically (type-only imports and guarded requires are not followed). */
function staticImports(file: string): string[] {
  const src = readFileSync(file, "utf8");
  return [...src.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+"([^"]+)";/gms)].flatMap((m) => {
    const spec = m[1]!;
    const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(file), spec) : null;
    if (!base) return [];
    const hit = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((ext) => base.replace(/\.tsx?$/, "") + ext).find((p) => existsSync(p) && statSync(p).isFile());
    return hit ? [hit] : [];
  });
}

function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const f = queue.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    queue.push(...staticImports(f));
  }
  return seen;
}

describe("bundle separation, device storage and logs (plan 70g)", () => {
  const live = reachable(join(PATIENT_AI, "LivePatientAssistant.tsx"));
  const rel = (f: string) => relative(SRC, f);

  it("the walk finds the live pieces, the shared session and the manual flow's own sheet and dialog", () => {
    for (const f of [
      "features/patients/assistant/PatientAssistant.tsx",
      "features/patients/assistant/PatientConfirm.tsx",
      "shared/assistant/live/session.ts",
      "features/appointments/components/ConfirmSlotSheet.tsx",
      "features/appointments/components/CancelAppointmentDialog.tsx",
    ]) {
      assert.ok(live.has(join(SRC, f)), f);
    }
  });

  it("reaches no sample data, no staff demo engine and no staff screens (sample data stays behind the manual flow's literal guard)", () => {
    const bad = [...live].map(rel).filter((f) => /fixtures\/(data|demo-clinic)|staff\/assistant\/(engine|DemoAssistantMount|useAssistantSession)|staff\/demo\/|staff\/components\/(?!assistant\/)/.test(f));
    assert.deepEqual(bad, []);
  });

  it("the patient feature still never imports the staff feature", () => {
    for (const f of [...live].map(rel).filter((f) => f.startsWith("features/patients/"))) {
      assert.doesNotMatch(readFileSync(join(SRC, f), "utf8"), /features\/staff/, f);
    }
  });

  it("no new file touches device storage or logs, and only api.ts and status.ts talk to the server", () => {
    const files = [
      ...readdirSync(PATIENT_AI).map((f) => join(PATIENT_AI, f)),
      join(PATIENT_AI, "phone/PatientAssistantPhone.tsx"),
      ...readdirSync(join(SRC, "shared/assistant/live")).map((f) => join(SRC, "shared/assistant/live", f)),
      join(SRC, "shared/assistant/view-model.ts"),
    ].filter((f) => statSync(f).isFile());
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      assert.doesNotMatch(src, /expo-secure-store|SecureStore|AsyncStorage|localStorage|sessionStorage|expo-file-system|MMKV/, `${rel(f)}: device storage`);
      assert.doesNotMatch(src, /console\./, `${rel(f)}: logging`);
      const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/^(import|export) type .*$/gm, "");
      if (!f.endsWith("/api.ts") && !f.endsWith("/status.ts")) assert.doesNotMatch(code, /authedRequest|fetch\(|\/api\/v1/, `${rel(f)}: network`);
    }
  });
});

describe("the Overview's AgentDesk AI badge (plan 70g amendment)", () => {
  const read = (f: string) => readFileSync(join(SRC, f), "utf8");

  it("'Coming soon' shows unless the live assistant is open, on the website card and the phone row", () => {
    const card = read("features/patients/components/dashboard/AgentDeskAISection.tsx");
    assert.match(card, /\{live \? null : <Badge label="Coming soon" tone="accent" \/>\}/);
    assert.match(card, /live = false/, "off unless told otherwise");
    assert.match(read("features/patients/components/dashboard/PatientOverview.tsx"), /const aiLive = usePatientAiOpen\(\);\s*const ai = <AgentDeskAISection onOpen=\{go\.assistant\} live=\{aiLive\} \/>;/);
    assert.match(read("features/patients/phone/PatientHomePhone.tsx"), /soon=\{!aiLive\}/);
  });

  it("the status check asks the server only behind the literal switch, never in demo mode", () => {
    const status = read("features/patients/assistant/status.ts");
    assert.match(status, /const SWITCH_ON: boolean = process\.env\.EXPO_PUBLIC_PATIENT_AI === "1" && !\(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\);/);
    assert.match(status, /SWITCH_ON \? fetchPatientAiStatus\(\) : Promise\.resolve\(null\)/);
  });

  it("the Overview reaches none of the conversation code", () => {
    for (const entry of ["features/patients/components/dashboard/PatientOverview.tsx", "features/patients/phone/PatientHomePhone.tsx"]) {
      const files = [...reachable(join(SRC, entry))].map((f) => relative(SRC, f));
      assert.ok(files.includes("features/patients/assistant/status.ts"), entry);
      const bad = files.filter((f) => /shared\/assistant\/live\/|features\/patients\/assistant\/(api|usePatientAssistant|PatientAssistant|LivePatientAssistant|PatientConfirm)/.test(f));
      assert.deepEqual(bad, [], entry);
    }
  });
});
