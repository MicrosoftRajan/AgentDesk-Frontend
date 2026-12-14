/// <reference types="node" />
/* Plan 70e: the live AgentDesk AI and real approval cards.
- adapter: server replies → panel bodies;
- session: the live conversation against a fake server;
- cards: server cards → the approval screens' rows;
- navigation and the app switch;
- bundle separation and no device storage (static). */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, it } from "node:test";

import type { ServerCard } from "../src/features/staff/api/ai-types.ts";
import { cleanReason, draftPreview, replyBody } from "../src/features/staff/assistant/live/adapter.ts";
import { createLiveSession, IN_PROGRESS_RETRIES } from "../src/features/staff/assistant/live/session.ts";
import { LIVE_TEXT } from "../src/features/staff/assistant/live/texts.ts";
import type { LiveApi, MessageBody, ServerReply } from "../src/features/staff/assistant/live/types.ts";
import { aiAvailability } from "../src/features/staff/lib/ai-availability.ts";
import {
  cardHistory,
  cardRefusal,
  cardToRequestView,
  countTotal,
  effectiveStatus,
  filterCards,
  recentCardHistory,
} from "../src/features/staff/lib/approvals-live.ts";
import { navFor, overflowFor, phoneTabsFor, staffPageTitle } from "../src/features/staff/nav.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/* ---- Fixtures (server shapes, no real people) ---------------------------------------------------- */

const doctor = { id: "doc-1", name: "Dr Test Rao", specialization: "General" };
const patient = { id: "pat-1", name: "Test Patient" };

const question = (choices = true): ServerReply => ({
  kind: "question",
  language: "hinglish",
  message: "Kaunsa doctor?",
  ...(choices ? { choices: [{ handle: "D1", label: "Dr Test Rao · General" }, { handle: "D2", label: "Dr Other · Skin" }] } : {}),
});
const draftReply = (action: "book" | "reschedule" | "cancel" = "book", token: string | null = "tok-123456789"): ServerReply => ({
  kind: "draft",
  language: "en",
  message: "Book Test Patient with Dr Test Rao on Fri 27 Nov at 11:00? Nothing changes until an admin approves it.",
  draft: {
    action,
    doctor,
    date: "2026-11-27",
    startTime: "11:00",
    patient,
    ...(action !== "book" ? { appointmentId: "appt-1" } : {}),
    ...(token ? { draftToken: token } : {}),
  },
});

const fail = (status: number, code: string) => Object.assign(new Error(code), { status, code });

/* ---- Adapter -------------------------------------------------------------------------------------- */

describe("live adapter: server replies as panel bodies", () => {
  it("answer and question without choices are text; refused is text; error is error", () => {
    for (const kind of ["answer", "question", "refused"] as const) {
      assert.deepEqual(replyBody({ kind, language: "en", message: "M" }), { body: { type: "text", text: "M" }, active: false });
    }
    assert.deepEqual(replyBody({ kind: "error", language: "en", message: "E" }), { body: { type: "error", text: "E" }, active: false });
  });

  it("choices keep the server's handle and label, and nothing else", () => {
    const { body, active } = replyBody(question());
    assert.equal(active, true);
    assert.deepEqual(body, {
      type: "choices",
      text: "Kaunsa doctor?",
      choices: [
        { label: "Dr Test Rao · General", pick: { field: "handle", handle: "D1" } },
        { label: "Dr Other · Skin", pick: { field: "handle", handle: "D2" } },
      ],
    });
  });

  it("a draft becomes a preview with the right times; it can be sent only with a token", () => {
    const book = replyBody(draftReply("book"));
    assert.equal(book.active, true);
    assert.equal(book.body.type, "preview");
    assert.deepEqual(draftPreview(draftReply("book").draft!), {
      kind: "book",
      action: "book",
      patientName: "Test Patient",
      doctorName: "Dr Test Rao",
      current: null,
      requested: { date: "2026-11-27", startTime: "11:00" },
      reason: null,
      draftToken: "tok-123456789",
    });
    assert.deepEqual(draftPreview(draftReply("reschedule").draft!).requested, { date: "2026-11-27", startTime: "11:00" });
    const cancel = draftPreview(draftReply("cancel").draft!);
    assert.deepEqual([cancel.current, cancel.requested], [{ date: "2026-11-27", startTime: "11:00" }, null]);
    assert.equal(replyBody(draftReply("book", null)).active, false, "no token (re-read later): shown, not sendable");
  });

  it("shows only the server's message and labels (no app wording about records)", () => {
    const src = readFileSync(join(import.meta.dirname, "../src/features/staff/assistant/live/adapter.ts"), "utf8");
    // Every text in a body comes from reply.message or a choice label.
    assert.doesNotMatch(src.replace(/\/\*[\s\S]*?\*\//g, ""), /text: "/);
  });

  it("reason: bookings only, one line, no control characters, 200 characters at most", () => {
    assert.equal(cleanReason("book", "  Fever\n\tsince\u0007 two days "), "Fever since two days");
    assert.equal(cleanReason("book", "x".repeat(300))!.length, 200);
    assert.equal(cleanReason("book", " \n "), undefined);
    assert.equal(cleanReason("reschedule", "anything"), undefined);
    assert.equal(cleanReason("cancel", "anything"), undefined);
  });
});

/* ---- Session -------------------------------------------------------------------------------------- */

type Call = { op: string; id?: string; body?: unknown };

function fakeServer(script: { send?: Array<ServerReply | Error | (() => Promise<{ reply: ServerReply; version: number }>)>; card?: ServerCard | Error } = {}) {
  const calls: Call[] = [];
  let convo = 0;
  let version = 1;
  const sends = [...(script.send ?? [])];
  const api: LiveApi = {
    async create() {
      convo += 1;
      version = 1;
      calls.push({ op: "create" });
      return { id: `c${convo}`, version, step: "idle", expiresAt: "2026-11-27T00:00:00Z" };
    },
    async get(id) {
      calls.push({ op: "get", id });
      version += 1;
      return { id, version, step: "idle", expiresAt: "2026-11-27T00:00:00Z", reply: question(false) };
    },
    async send(id, body) {
      calls.push({ op: "send", id, body });
      const next = sends.shift();
      if (!next) throw new Error("no scripted reply");
      if (next instanceof Error) throw next;
      if (typeof next === "function") return next();
      version += 1;
      return { reply: next, version };
    },
    async end(id) {
      calls.push({ op: "end", id });
    },
    async createCard(body) {
      calls.push({ op: "card", body });
      if (script.card instanceof Error) throw script.card;
      return script.card ?? card({ id: "card-1" });
    },
  };
  return { api, calls };
}

let ids = 0;
const newId = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`;
const settle = () => new Promise<void>((r) => setTimeout(r, 0));
const flush = async () => {
  for (let i = 0; i < 10; i++) await settle();
};

function session(script: Parameters<typeof fakeServer>[0] = {}, role: "admin" | "receptionist" = "receptionist") {
  const server = fakeServer(script);
  const waits: number[] = [];
  const s = createLiveSession({ api: server.api, role, newId, wait: async (ms) => void waits.push(ms) });
  return { s, ...server, waits };
}

const sends = (calls: Call[]) => calls.filter((c) => c.op === "send").map((c) => c.body as MessageBody);
const last = (s: ReturnType<typeof createLiveSession>) => s.getSnapshot().conversation.messages.at(-1)!;

describe("live session", () => {
  it("creates one conversation, sends the text with a uuid and the version, and shows the reply", async () => {
    const { s, calls } = session({ send: [question(), question(false)] });
    s.dispatch({ type: "text", text: "  Asha ko kal book karo " });
    assert.equal(s.getSnapshot().busy, true);
    await flush();
    const state = s.getSnapshot();
    assert.equal(state.busy, false);
    assert.equal(state.conversation.language, "hinglish");
    assert.deepEqual(
      state.conversation.messages.map((m) => [m.from, m.body.type]),
      [
        ["staff", "text"],
        ["assistant", "choices"],
      ],
    );
    assert.equal(state.conversation.activeId, last(s).id);
    const [first] = sends(calls);
    assert.equal(first!.version, 1);
    assert.ok("text" in first! && first.text === "Asha ko kal book karo");
    s.dispatch({ type: "text", text: "next" });
    await flush();
    const [, second] = sends(calls);
    assert.equal(calls.filter((c) => c.op === "create").length, 1);
    assert.equal(second!.version, 2, "the version from the last answer");
    assert.notEqual(second!.clientMessageId, first!.clientMessageId);
  });

  it("a tapped choice sends only the handle, and shows the label as the staff message", async () => {
    const { s, calls } = session({ send: [question(), draftReply()] });
    s.dispatch({ type: "text", text: "book" });
    await flush();
    const choices = last(s);
    s.dispatch({ type: "pick", messageId: choices.id, pick: { field: "handle", handle: "D1" }, label: "Dr Test Rao · General" });
    await flush();
    const body = sends(calls)[1]!;
    assert.deepEqual(Object.keys(body).sort(), ["choice", "clientMessageId", "version"]);
    assert.deepEqual((body as { choice: unknown }).choice, { handle: "D1" });
    const msgs = s.getSnapshot().conversation.messages;
    assert.deepEqual(msgs[2]!.body, { type: "text", text: "Dr Test Rao · General" });
    // An older message's buttons do nothing.
    s.dispatch({ type: "pick", messageId: choices.id, pick: { field: "handle", handle: "D2" }, label: "x" });
    await flush();
    assert.equal(sends(calls).length, 2);
  });

  it("a second send or tap while a reply is pending is ignored (one request at a time)", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const { s, calls } = session({ send: [async () => (await gate, { reply: question(false), version: 2 })] });
    s.dispatch({ type: "text", text: "one" });
    s.dispatch({ type: "text", text: "two" });
    await flush();
    assert.equal(sends(calls).length, 1);
    release();
    await flush();
    assert.equal(s.getSnapshot().conversation.messages.filter((m) => m.from === "staff").length, 1);
  });

  it("stale: re-reads the conversation and shows its last reply with the new version", async () => {
    const { s, calls } = session({ send: [fail(409, "CONVERSATION_STALE"), question(false)] });
    s.dispatch({ type: "text", text: "hello" });
    await flush();
    assert.deepEqual(
      calls.map((c) => c.op),
      ["create", "send", "get"],
    );
    assert.deepEqual(last(s).body, { type: "text", text: "Kaunsa doctor?" });
    s.dispatch({ type: "text", text: "again" });
    await flush();
    assert.equal(sends(calls)[1]!.version, 2, "the version from the re-read");
  });

  it("in progress: keeps waiting and asks again with the same clientMessageId", async () => {
    const { s, calls, waits } = session({ send: [fail(409, "MESSAGE_IN_PROGRESS"), fail(409, "MESSAGE_IN_PROGRESS"), question(false)] });
    s.dispatch({ type: "text", text: "hello" });
    await flush();
    const bodies = sends(calls);
    assert.equal(bodies.length, 3);
    assert.equal(new Set(bodies.map((b) => b.clientMessageId)).size, 1);
    assert.equal(waits.length, 2);
    assert.equal(last(s).body.type, "text");
    assert.ok(IN_PROGRESS_RETRIES >= 2);
  });

  it("503 shows 'not available', 429 the rate-limit line, a network failure the offline line", async () => {
    for (const [error, key] of [
      [fail(503, "AI_UNAVAILABLE"), "unavailable"],
      [fail(429, "AI_RATE_LIMITED"), "rateLimited"],
      [fail(0, "NETWORK"), "network"],
      [new Error("boom"), "failed"],
    ] as const) {
      const { s } = session({ send: [error] });
      s.dispatch({ type: "text", text: "hello" });
      await flush();
      assert.deepEqual(last(s).body, { type: "error", text: LIVE_TEXT[key].en });
      assert.equal(s.getSnapshot().busy, false);
    }
  });

  it("an ended conversation (404) is replaced once and the message sent again", async () => {
    const { s, calls } = session({ send: [question(false), fail(404, "CONVERSATION_NOT_FOUND"), question(false)] });
    s.dispatch({ type: "text", text: "one" });
    await flush();
    s.dispatch({ type: "text", text: "two" });
    await flush();
    assert.deepEqual(
      calls.map((c) => [c.op, c.id]),
      [
        ["create", undefined],
        ["send", "c1"],
        ["send", "c1"],
        ["create", undefined],
        ["send", "c2"],
      ],
    );
  });

  it("Send for approval sends the token once, a booking's reason cleaned, and shows the submitted card", async () => {
    const { s, calls } = session({ send: [draftReply(), question(false)], card: card({ id: "card-9", action: "book" }) });
    s.dispatch({ type: "text", text: "book" });
    await flush();
    const preview = last(s);
    s.dispatch({ type: "submit", messageId: preview.id, reason: "Fever\nagain" });
    s.dispatch({ type: "submit", messageId: preview.id, reason: "x" });
    await flush();
    const cards = calls.filter((c) => c.op === "card");
    assert.deepEqual(cards, [{ op: "card", body: { draftToken: "tok-123456789", reason: "Fever again" } }]);
    assert.deepEqual(last(s).body, { type: "submitted", text: LIVE_TEXT.submittedReceptionist.en, requestId: "card-9", kind: "book" });
    assert.equal(s.getSnapshot().conversation.activeId, null);
    // The server released the conversation: the next send re-reads its version first.
    s.dispatch({ type: "text", text: "next" });
    await flush();
    assert.deepEqual(
      calls.slice(-2).map((c) => c.op),
      ["get", "send"],
    );
  });

  it("a reschedule or cancel sends no reason; an admin gets the admin wording", async () => {
    const { s, calls } = session({ send: [draftReply("cancel")], card: card({ id: "c", action: "cancel" }) }, "admin");
    s.dispatch({ type: "text", text: "cancel" });
    await flush();
    s.dispatch({ type: "submit", messageId: last(s).id, reason: "because" });
    await flush();
    assert.deepEqual(calls.find((c) => c.op === "card")!.body, { draftToken: "tok-123456789" });
    assert.equal((last(s).body as { text: string }).text, LIVE_TEXT.submittedAdmin.en);
  });

  it("DRAFT_INVALID and a taken slot show their lines; a draft without a token is never sent", async () => {
    for (const [error, key] of [
      [fail(400, "DRAFT_INVALID"), "draftInvalid"],
      [fail(409, "SLOT_NOT_AVAILABLE"), "slotTaken"],
    ] as const) {
      const { s } = session({ send: [draftReply()], card: error });
      s.dispatch({ type: "text", text: "book" });
      await flush();
      s.dispatch({ type: "submit", messageId: last(s).id });
      await flush();
      assert.deepEqual(last(s).body, { type: "error", text: LIVE_TEXT[key].en });
    }
    const { s, calls } = session({ send: [draftReply("book", null)] });
    s.dispatch({ type: "text", text: "book" });
    await flush();
    s.dispatch({ type: "submit", messageId: last(s).id });
    await flush();
    assert.equal(calls.filter((c) => c.op === "card").length, 0);
  });

  it("Change and Discard are local; clear ends the server conversation and drops a late answer", async () => {
    const { s, calls } = session({ send: [draftReply(), draftReply()] });
    s.dispatch({ type: "text", text: "book" });
    await flush();
    s.dispatch({ type: "discard", messageId: last(s).id });
    assert.deepEqual(last(s).body, { type: "text", text: LIVE_TEXT.discarded.en });
    assert.equal(s.getSnapshot().conversation.activeId, null);

    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const late = session({ send: [async () => (await gate, { reply: question(), version: 9 })] });
    late.s.dispatch({ type: "text", text: "slow" });
    await flush();
    late.s.dispatch({ type: "clear" });
    release();
    await flush();
    assert.deepEqual(late.s.getSnapshot().conversation.messages, []);
    assert.deepEqual(
      late.calls.map((c) => c.op),
      ["create", "send", "end"],
    );
    assert.equal(calls.filter((c) => c.op === "end").length, 0);
  });

  it("dispose (sign-out, role change) drops everything, including an answer still on its way", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const { s } = session({ send: [async () => (await gate, { reply: question(), version: 2 })] });
    let notified = 0;
    s.subscribe(() => (notified += 1));
    s.dispatch({ type: "text", text: "hello" });
    await flush();
    const before = notified;
    s.dispatch({ type: "text", text: "x" });
    s.dispose();
    release();
    await flush();
    assert.deepEqual(s.getSnapshot().conversation.messages, []);
    assert.equal(notified, before, "no listener hears the late answer");
  });

  it("message ids are uuids v4", async () => {
    const { newMessageId } = await import("../src/features/staff/assistant/live/ids.ts");
    for (let i = 0; i < 20; i++) assert.match(newMessageId(), UUID);
  });
});

/* ---- Cards ---------------------------------------------------------------------------------------- */

const NOW = new Date("2026-11-26T06:00:00.000Z");
const MIN = 60_000;
const iso = (offsetMin: number) => new Date(NOW.getTime() + offsetMin * MIN).toISOString();

function card(over: Partial<ServerCard> = {}): ServerCard {
  return {
    id: "card-1",
    action: "reschedule",
    status: "pending",
    createdAt: iso(-5),
    expiresAt: iso(25),
    requestedBy: { name: "Test Receptionist", role: "receptionist" },
    sentByMe: false,
    canDecide: true,
    doctor,
    patient,
    date: "2026-11-27",
    startTime: "11:00",
    appointment: { id: "appt-1", date: "2026-11-27", startTime: "09:30" },
    reason: null,
    decidedBy: null,
    decidedAt: null,
    decisionNote: null,
    ...over,
  };
}

describe("cards as approval rows", () => {
  it("a pending card an admin may decide", () => {
    const v = cardToRequestView(card(), true, NOW);
    assert.equal(v.status, "pending");
    assert.equal(v.canDecide, true);
    assert.equal(v.blockedReason, null);
    assert.equal(v.expiresInMs, 25 * MIN);
    assert.deepEqual(v.original, { date: "2026-11-27", startTime: "09:30", endTime: null, status: null });
    assert.deepEqual(v.requested, { date: "2026-11-27", startTime: "11:00" });
    assert.equal(v.requestedByLabel, "Test Receptionist");
    assert.deepEqual(v.patient, { id: "pat-1", fullName: "Test Patient", dateOfBirth: null });
  });

  it("blocked reasons match the server: own, expired, decided; receptionists never decide", () => {
    assert.equal(cardToRequestView(card({ sentByMe: true, canDecide: false }), true, NOW).blockedReason, "own");
    assert.equal(cardToRequestView(card({ sentByMe: true, canDecide: false }), true, NOW).requestedByLabel, "You");
    const late = cardToRequestView(card({ expiresAt: iso(-1) }), true, NOW);
    assert.deepEqual([late.status, late.blockedReason, late.canDecide, late.expiresInMs], ["expired", "expired", false, null]);
    const decided = cardToRequestView(card({ status: "rejected", canDecide: false, decidedBy: { name: "Admin Two" }, decidedAt: iso(-1), decisionNote: "No" }), true, NOW);
    assert.deepEqual([decided.blockedReason, decided.decidedByLabel, decided.note], ["decided", "Admin Two", "No"]);
    assert.equal(cardToRequestView(card(), false, NOW).blockedReason, "not-admin");
    assert.equal(cardToRequestView(card(), false, NOW).canDecide, false);
    // The server's canDecide is respected even when the app sees no reason.
    assert.equal(cardToRequestView(card({ canDecide: false }), true, NOW).canDecide, false);
  });

  it("each kind: a booking has no visit yet; a cancel asks for no time; an approved reschedule hides the old time", () => {
    const book = cardToRequestView(card({ action: "book", appointment: null, reason: "Fever" }), true, NOW);
    assert.deepEqual([book.original, book.requested, book.reason], [null, { date: "2026-11-27", startTime: "11:00" }, null]);
    assert.equal(cardToRequestView(card({ action: "cancel" }), true, NOW).requested, null);
    assert.equal(cardToRequestView(card({ status: "approved", decidedAt: iso(-1), decidedBy: { name: "A" } }), true, NOW).original, null);
    for (const status of ["pending", "approved", "rejected", "expired"] as const) {
      assert.equal(cardToRequestView(card({ status }), true, NOW).status, status);
    }
  });

  it("filters: pending oldest first and late pending counted as expired; others newest activity first", () => {
    const a = card({ id: "a", createdAt: iso(-10) });
    const b = card({ id: "b", createdAt: iso(-2) });
    const late = card({ id: "late", createdAt: iso(-40), expiresAt: iso(-10) });
    const done = card({ id: "done", status: "approved", createdAt: iso(-60), decidedAt: iso(-1) });
    const all = [b, late, done, a];
    assert.deepEqual(filterCards(all, "pending", NOW).map((c) => c.id), ["a", "b"]);
    assert.deepEqual(filterCards(all, "expired", NOW).map((c) => c.id), ["late"]);
    assert.deepEqual(filterCards(all, "all", NOW).map((c) => c.id), ["done", "b", "a", "late"]);
    assert.equal(effectiveStatus(late, NOW), "expired");
    assert.equal(countTotal({ pending: 1, approved: 2, rejected: 3, expired: 4 }), 10);
  });

  it("history from the card itself: sent, then decided or expired", () => {
    assert.deepEqual(
      cardHistory(card({ sentByMe: true }), NOW).map((h) => [h.action, h.label]),
      [["submitted", "Sent by you"]],
    );
    assert.deepEqual(
      cardHistory(card({ status: "approved", decidedAt: iso(-1), decidedBy: { name: "Admin Two" } }), NOW).map((h) => [h.action, h.label]),
      [
        ["submitted", "Sent by Test Receptionist"],
        ["approved", "Approved by Admin Two"],
      ],
    );
    assert.deepEqual(
      cardHistory(card({ expiresAt: iso(-1) }), NOW).map((h) => h.action),
      ["submitted", "expired"],
    );
    const recent = recentCardHistory([card({ id: "x", createdAt: iso(-30) }), card({ id: "y", createdAt: iso(-3) })], NOW);
    assert.deepEqual(recent.map((h) => h.requestId), ["y", "x"]);
  });

  it("refusals: a taken slot lists nearby times; a decided card says so", () => {
    const fmt = (t: string) => `T${t}`;
    assert.equal(
      cardRefusal({ code: "SLOT_NOT_AVAILABLE", alternatives: [{ startTime: "10:00" }] }, fmt),
      "That time is no longer free. Free nearby: T10:00. Reject this request so the front desk can send a new time.",
    );
    assert.match(cardRefusal({ code: "ACTION_NOT_PENDING" }, fmt), /already been decided or has expired/);
    assert.match(cardRefusal(null, fmt), /Nothing was changed/);
  });
});

/* ---- Navigation and the switch -------------------------------------------------------------------- */

describe("navigation and the app switch", () => {
  const keys = (items: readonly { key: string }[]) => items.map((i) => i.key);

  it("Approvals (admin) and My requests (receptionist) appear with demo mode or with real cards; never for doctors", () => {
    assert.ok(!keys(navFor("admin")).includes("approvals"));
    assert.ok(keys(navFor("admin", true)).includes("approvals"));
    assert.ok(keys(navFor("admin", false, true)).includes("approvals"));
    assert.ok(!keys(navFor("receptionist")).includes("requests"));
    assert.ok(keys(navFor("receptionist", false, true)).includes("requests"));
    assert.deepEqual(keys(navFor("doctor", false, true)), keys(navFor("doctor")));
    assert.ok(!keys(navFor("admin", false, true)).includes("requests"));
    assert.ok(!keys(navFor("receptionist", false, true)).includes("approvals"));
    // Demo mode keeps its own list, unchanged.
    assert.deepEqual(keys(navFor("admin", true, true)), keys(navFor("admin", true)));
    assert.deepEqual(keys(phoneTabsFor("admin", false, true)), keys(navFor("admin", false, true).filter((i) => i.phoneTab !== false)));
    assert.deepEqual(keys(overflowFor("admin", false, true)), keys(overflowFor("admin")));
    assert.equal(staffPageTitle("admin", "/staff/admin/approvals/abc", false, true), "Approvals");
  });

  it("Ask AI and real cards show only with the switch on and the server's yes; never for doctors", () => {
    const yes = { available: true, cards: true };
    assert.deepEqual(aiAvailability({ switchOn: true, role: "admin", status: yes }), { assistant: true, cards: true });
    assert.deepEqual(aiAvailability({ switchOn: true, role: "receptionist", status: { available: false, cards: true } }), { assistant: false, cards: true });
    assert.deepEqual(aiAvailability({ switchOn: false, role: "admin", status: yes }), { assistant: false, cards: false });
    assert.deepEqual(aiAvailability({ switchOn: true, role: "doctor", status: yes }), { assistant: false, cards: false });
    assert.deepEqual(aiAvailability({ switchOn: true, role: "admin", status: null }), { assistant: false, cards: false });
    assert.deepEqual(aiAvailability({ switchOn: true, role: "admin", status: { available: true } }), { assistant: true, cards: false });
  });

  it("the switch is the literal build-time flag, and demo mode wins", () => {
    const src = readFileSync(join(import.meta.dirname, "../src/features/staff/ai-switch.ts"), "utf8");
    assert.match(src, /process\.env\.EXPO_PUBLIC_AI_ASSISTANT === "1" && !\(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\)/);
    const routes = readFileSync(join(import.meta.dirname, "../src/features/staff/components/FrontDeskRoutes.tsx"), "utf8");
    assert.match(routes, /AI_ASSISTANT_SWITCH \? <LiveApprovalsScreen/);
    assert.match(routes, /AI_ASSISTANT_SWITCH \? <LiveMyRequestsScreen/);
    // 70e Q1: the manual form stays demo-only.
    assert.match(routes, /<NewRequestScreen /);
    assert.doesNotMatch(routes, /AI_ASSISTANT_SWITCH[^\n]*NewRequest/);
  });
});

/* ---- Bundle separation and device storage --------------------------------------------------------- */

const SRC = resolve(import.meta.dirname, "../src");
const STAFF = join(SRC, "features/staff");

/** Relative files a file imports at runtime (type-only imports and exports are erased). */
function valueImports(file: string): string[] {
  const src = readFileSync(file, "utf8");
  const specs = [
    ...src.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+"([^"]+)";/gms),
    ...src.matchAll(/require\("([^"]+)"\)/g),
  ].map((m) => m[1]!);
  return specs.flatMap((spec) => {
    const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(file), spec) : null;
    if (!base) return [];
    const hit = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((ext) => base.replace(/\.tsx?$/, "") + ext).find((p) => existsSync(p) && !p.endsWith("/"));
    return hit && /\.tsx?$/.test(hit) ? [hit] : [];
  });
}

function reachable(entries: string[]): Set<string> {
  const seen = new Set<string>();
  const queue = entries.map((e) => join(STAFF, e));
  while (queue.length) {
    const f = queue.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    queue.push(...valueImports(f));
  }
  return seen;
}

const LIVE_ENTRIES = [
  "assistant/LiveAssistantMount.tsx",
  "assistant/live/useLiveAssistant.ts",
  "components/approvals/LiveApprovalsScreen.tsx",
  "hooks/useAiStatus.ts",
  "hooks/useApprovalCards.ts",
  "api/ai-actions.ts",
  "lib/approvals-live.ts",
];

/* The sample store, its seeds, its access hooks and the demo engine. (demo/rules.ts and demo/slots.ts
are pure rule functions that the approval labels already use in every build; they hold no sample data.) */
const DEMO_ONLY = [
  "assistant/engine.ts",
  "assistant/DemoAssistantMount.tsx",
  "assistant/useAssistantSession.ts",
  "demo/index.ts",
  "demo/store.ts",
  "demo/seed.ts",
  "demo/doctor-seed.ts",
  "demo/sample-patient-summary.ts",
  "hooks/useStaffDemo.ts",
  "hooks/useDoctorDemo.ts",
];

describe("bundle separation and device storage (plan 70e)", () => {
  const live = reachable(LIVE_ENTRIES);

  it("the import walk finds the live files", () => {
    for (const f of ["assistant/live/session.ts", "assistant/AssistantMount.tsx", "components/assistant/AssistantPanel.tsx", "components/approvals/ApprovalsView.tsx"]) {
      assert.ok(live.has(join(STAFF, f)), f);
    }
  });

  it("nothing reachable from the live assistant or the real approval screens imports the sample store or the demo engine", () => {
    const bad = DEMO_ONLY.map((f) => join(STAFF, f)).filter((f) => live.has(f));
    assert.deepEqual(bad.map((f) => relative(STAFF, f)), []);
  });

  it("none of the new files touches device storage or logs", () => {
    const files = [
      ...LIVE_ENTRIES,
      "assistant/view-model.ts",
      "assistant/live/api.ts",
      "assistant/live/adapter.ts",
      "assistant/live/session.ts",
      "assistant/live/texts.ts",
      "assistant/live/types.ts",
      "assistant/live/ids.ts",
      "api/ai-types.ts",
      "lib/ai-availability.ts",
      "ai-switch.ts",
      "components/approvals/ApprovalsView.tsx",
      "components/approvals/ApprovalDetailView.tsx",
      "components/requests/MyRequestsView.tsx",
    ];
    for (const f of files) {
      const src = readFileSync(join(STAFF, f), "utf8");
      assert.doesNotMatch(src, /expo-secure-store|SecureStore|AsyncStorage|localStorage|sessionStorage|expo-file-system|MMKV/, `${f}: device storage`);
      assert.doesNotMatch(src, /console\./, `${f}: logging`);
    }
  });
});
