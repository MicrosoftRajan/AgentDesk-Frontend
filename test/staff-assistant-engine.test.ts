/* AgentDesk AI preview (plan 36d), milestone 3: matching, the conversation engine and the replies.
The engine only reads the staff sample store and creates *pending* requests through its submit. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  newConversation,
  previewStillFree,
  respond,
  suggestions,
  MESSAGE_LIMIT,
  type AssistantEvent,
  type Body,
  type Conversation,
  type EngineContext,
  type Message,
} from "../src/features/staff/assistant/engine.ts";
import { matchNames, nameWords, plainName } from "../src/features/staff/assistant/match.ts";
import { parseMessage } from "../src/features/staff/assistant/parse.ts";
import { R, refusalText } from "../src/features/staff/assistant/replies.ts";
import { sampleSlots, type RuleCode } from "../src/features/staff/demo/rules.ts";
import { seedStaffDemo } from "../src/features/staff/demo/seed.ts";
import { createStaffDemoStore, type StaffDemoStore } from "../src/features/staff/demo/store.ts";
import type { Actor, RequestInput } from "../src/features/staff/demo/types.ts";

const NOW = new Date("2026-12-03T04:30:00Z"); // Thu 3 Dec, 10:00 clinic time
const FRI = "2026-12-04";
const SAT = "2026-12-05";
const MON = "2026-12-07";
const RECEPTION: Actor = { userId: "u-recep", role: "receptionist" };
const ADMIN: Actor = { userId: "u-admin", role: "admin" };
const OTHER_ADMIN: Actor = { userId: "u-admin-2", role: "admin" };

type Harness = { store: StaffDemoStore; ctx: () => EngineContext; submits: RequestInput[] };

function harness(actor: Actor = RECEPTION): Harness {
  const store = createStaffDemoStore({ now: () => NOW, seed: seedStaffDemo });
  const submits: RequestInput[] = [];
  return {
    store,
    submits,
    ctx: () => ({
      state: store.getSnapshot(),
      now: NOW,
      actor,
      submit: (input) => {
        submits.push(input);
        return store.submit(input, actor);
      },
    }),
  };
}

function send(h: Harness, c: Conversation, text: string): Conversation {
  const next = respond(c, { type: "text", text }, h.ctx());
  assertNoInventedIds(h, next);
  return next;
}

function act(h: Harness, c: Conversation, event: AssistantEvent): Conversation {
  const next = respond(c, event, h.ctx());
  assertNoInventedIds(h, next);
  return next;
}

function last(c: Conversation): Message {
  return c.messages[c.messages.length - 1]!;
}

function body<T extends Body["type"]>(c: Conversation, type: T): Extract<Body, { type: T }> {
  const b = last(c).body;
  assert.equal(b.type, type, `expected a ${type} reply, got ${b.type}: ${"text" in b ? b.text : ""}`);
  return b as Extract<Body, { type: T }>;
}

/** Picks the choice whose label includes `label` on the active message. */
function choose(h: Harness, c: Conversation, label: string): Conversation {
  const b = body(c, "choices");
  const choice = b.choices.find((x) => x.label.includes(label));
  assert.ok(choice, `no choice "${label}" in ${b.choices.map((x) => x.label).join(" | ")}`);
  return act(h, c, { type: "pick", messageId: last(c).id, pick: choice.pick, label: choice.label });
}

function pickSlot(h: Harness, c: Conversation, startTime: string): Conversation {
  const b = body(c, "slots");
  const slot = b.slots.find((s) => s.startTime === startTime);
  assert.ok(slot, `no slot ${startTime}`);
  return act(h, c, { type: "pick", messageId: last(c).id, pick: { field: "slot", doctorId: b.doctorId, date: b.date, time: startTime }, label: startTime });
}

/** Every id the assistant offers exists in the sample store, and every slot is really free. */
function assertNoInventedIds(h: Harness, c: Conversation) {
  const s = h.store.getSnapshot();
  const ids = new Set([...s.patients, ...s.doctors, ...s.visits, ...s.requests].map((x) => x.id));
  for (const m of c.messages) {
    const b = m.body;
    if (b.type === "choices") {
      for (const { pick } of b.choices) {
        if (pick.field === "patient" || pick.field === "doctor" || pick.field === "visit") assert.ok(ids.has(pick.id), `invented id ${pick.id}`);
      }
    }
    if (b.type === "patients") for (const p of b.patients) assert.ok(ids.has(p.patientId));
    if (b.type === "submitted") assert.ok(ids.has(b.requestId));
    if (b.type === "slots" && m.id === c.activeId) {
      assert.ok(s.doctors.some((d) => d.id === b.doctorId), "slots for a real doctor");
      // Free in the store (a reschedule may also use the time its own visit frees up).
      const own = s.visits.filter((v) => v.doctorId === b.doctorId && v.date === b.date).map((v) => v.id);
      const free = new Set([undefined, ...own].flatMap((ignore) => sampleSlots(s, b.doctorId, b.date, NOW, ignore)).map((x) => x.startTime));
      for (const slot of b.slots) assert.ok(free.has(slot.startTime), `invented slot ${slot.startTime}`);
    }
  }
}

const DONE_WORDS = /\b(booked|cancelled|canceled|rescheduled|done|confirmed)\b|ho gaya|ho gayi|हो गया|हो गई/i;

describe("matching", () => {
  it("name words drop Dr and (Sample)", () => {
    assert.deepEqual(nameWords("Dr Kavya Rao (Sample)"), ["kavya", "rao"]);
    assert.equal(plainName("Riya Sharma (Sample)"), "Riya Sharma");
  });
  it("direct, prefix and sound-alike matches", () => {
    const s = seedStaffDemo(NOW);
    const m = (text: string) => {
      const r = parseMessage(text, "2026-12-03");
      assert.ok(r.ok);
      return matchNames(s, r.parsed);
    };
    const riya = m("find riya");
    assert.equal(riya.patient.kind, "one");
    assert.ok(riya.patient.kind === "one" && riya.patient.sure && riya.patient.item.id === "spat-1");
    const prefix = m("find sharm");
    assert.ok(prefix.patient.kind === "one" && prefix.patient.sure);
    const hindi = m("रिया को खोजो");
    assert.ok(hindi.patient.kind === "one" && !hindi.patient.sure && hindi.patient.item.id === "spat-1", "Devanagari is never sure");
    const split = m("book riya with kavya");
    assert.ok(split.patient.kind === "one" && split.patient.item.id === "spat-1");
    assert.ok(split.doctor.kind === "one" && split.doctor.item.id === "sdoc-1");
    const dr = m("डॉक्टर राव कल खाली हैं");
    assert.ok(dr.doctor.kind === "one" && dr.doctor.item.id === "sdoc-1" && !dr.doctor.sure);
    assert.equal(m("find xyzzy").patient.kind, "none");
  });
});

describe("assistant engine", () => {
  it("explains what it can do when it doesn't understand", () => {
    const h = harness();
    const c = send(h, newConversation(), "hello there");
    assert.equal(body(c, "text").text, R.notUnderstood.en);
    assert.equal(c.messages[0]!.from, "staff");
  });

  it("ignores empty input and refuses over-long input", () => {
    const h = harness();
    const c0 = newConversation();
    assert.equal(send(h, c0, "   "), c0);
    const c = send(h, c0, "x".repeat(501));
    assert.equal(body(c, "error").text, R.tooLong.en);
    assert.equal(c.messages.length, 1, "the over-long text is not kept");
  });

  describe("find a patient", () => {
    it("English: shows the card with upcoming visits", () => {
      const h = harness();
      const b = body(send(h, newConversation(), "Find Riya Sharma"), "patients");
      assert.equal(b.patients[0]!.patientId, "spat-1");
      assert.deepEqual(b.patients[0]!.visits.map((v) => v.visitId), ["svis-1", "svis-6"]);
    });
    it("Hindi: a sound-alike match asks first, then answers in Hindi", () => {
      const h = harness();
      let c = send(h, newConversation(), "रिया को खोजो");
      assert.equal(c.language, "hi");
      assert.equal(body(c, "choices").text, R.didYouMeanPatient.hi);
      c = choose(h, c, "Riya Sharma");
      assert.match(body(c, "patients").text, /की जानकारी/);
    });
    it("an unknown name lists the sample patients instead of guessing", () => {
      const h = harness();
      const b = body(send(h, newConversation(), "find xyzzy"), "choices");
      assert.match(b.text, /xyzzy/);
      assert.equal(b.choices.length, 5);
    });
  });

  describe("check free times", () => {
    it("English: lists only free slots from the store", () => {
      const h = harness();
      const b = body(send(h, newConversation(), "Is Dr Rao free tomorrow?"), "slots");
      assert.equal(b.doctorId, "sdoc-1");
      assert.equal(b.date, FRI);
      assert.ok(!b.slots.some((s) => s.startTime === "09:00"), "Riya's 9:00 visit holds that slot");
      assert.equal(b.slots[0]!.startTime, "09:15");
    });
    it("Hinglish: kal is confirmed, never guessed", () => {
      const h = harness();
      let c = send(h, newConversation(), "Dr Rao kal kab free hai?");
      assert.equal(c.language, "hinglish");
      const ask = body(c, "choices");
      assert.match(ask.text, /kal/);
      assert.deepEqual(
        ask.choices.map((x) => x.pick),
        [{ field: "date", date: FRI }, { field: "otherDate" }],
        "yesterday has passed, so only tomorrow and 'another day' are offered",
      );
      c = choose(h, c, "Kal");
      assert.equal(body(c, "slots").date, FRI);
    });
    it("a specialty finds the doctor", () => {
      const h = harness();
      const b = body(send(h, newConversation(), "any skin doctor free on saturday?"), "slots");
      assert.equal(b.doctorId, "sdoc-2");
      assert.equal(b.date, SAT);
      assert.ok(!b.slots.some((s) => s.startTime === "16:00"));
    });
    it("picking a free slot starts a booking that asks for the patient", () => {
      const h = harness();
      let c = send(h, newConversation(), "Is Dr Rao free tomorrow?");
      c = pickSlot(h, c, "10:00");
      assert.equal(c.draft?.intent, "book");
      c = choose(h, c, "Meera Iyer");
      const p = body(c, "preview").preview;
      assert.deepEqual(p.input, { kind: "book", patientId: "spat-3", doctorId: "sdoc-1", date: FRI, startTime: "10:00", reason: undefined });
    });
  });

  describe("book", () => {
    it("English: preview, then submit creates a pending booking and no visit", () => {
      const h = harness();
      let c = send(h, newConversation(), "Book Meera with Dr Rao tomorrow at 10am");
      const pv = body(c, "preview");
      assert.equal(pv.preview.kind, "book");
      assert.deepEqual(pv.preview.requested, { date: FRI, startTime: "10:00" });
      assert.equal(h.submits.length, 0, "nothing is sent before Submit");
      const visitsBefore = h.store.getSnapshot().visits.length;
      c = act(h, c, { type: "submit", messageId: last(c).id });
      const sub = body(c, "submitted");
      assert.equal(sub.kind, "book");
      assert.doesNotMatch(sub.text, DONE_WORDS);
      assert.match(sub.text, /pending/);
      const req = h.store.getSnapshot().requests.find((r) => r.id === sub.requestId)!;
      assert.equal(req.status, "pending");
      assert.equal(req.requestedBy.userId, RECEPTION.userId);
      assert.equal(h.store.getSnapshot().visits.length, visitsBefore, "no visit until an admin approves");
      assert.equal(c.draft, null);
    });
    it("a bare hour asks morning or evening", () => {
      const h = harness();
      let c = send(h, newConversation(), "Book Meera with Dr Rao tomorrow 4 baje");
      const ask = body(c, "choices");
      assert.equal(ask.text, R.confirmMeridiem.hinglish);
      assert.deepEqual(ask.choices.map((x) => x.pick), [{ field: "time", time: "04:00" }, { field: "time", time: "16:00" }]);
      c = choose(h, c, "4:00 PM");
      assert.deepEqual(body(c, "preview").preview.requested, { date: FRI, startTime: "16:00" });
    });
    it("Hinglish kal + bare hour: asks the day, then the time", () => {
      const h = harness();
      let c = send(h, newConversation(), "Meera ka appointment Dr Rao ke saath kal 10 baje book karo");
      assert.match(body(c, "choices").text, /kal/);
      c = choose(h, c, "Kal");
      assert.equal(body(c, "choices").text, R.confirmMeridiem.hinglish);
      c = choose(h, c, "10:00 AM");
      assert.equal(body(c, "preview").preview.kind, "book");
      assert.match(body(c, "preview").text, /Admin ke approve/);
    });
    it("a taken time offers the free ones instead", () => {
      const h = harness();
      const b = body(send(h, newConversation(), "book Meera with Dr Rao on friday at 9am"), "slots");
      assert.match(b.text, /isn't free/);
      assert.ok(!b.slots.some((s) => s.startTime === "09:00"));
    });
    it("a past date is reported, not moved to next year", () => {
      const h = harness();
      const b = body(send(h, newConversation(), "book meera with dr rao on 1 dec at 10am"), "choices");
      assert.match(b.text, /already passed/);
    });
    it("a date beyond 90 days is refused", () => {
      const h = harness();
      const b = body(send(h, newConversation(), "book meera with dr rao on 2027-06-01 at 10am"), "choices");
      assert.match(b.text, /90 days/);
    });
    it("a refused submit shows fresh free times", () => {
      const h = harness();
      let c = send(h, newConversation(), "Book Meera with Dr Rao tomorrow at 10am");
      const ctx: EngineContext = { ...h.ctx(), submit: () => ({ ok: false, code: "SLOT_NOT_AVAILABLE" as RuleCode, message: "", alternatives: [] }) };
      c = respond(c, { type: "submit", messageId: last(c).id }, ctx);
      const b = body(c, "slots");
      assert.match(b.text, /wasn't sent/);
      assert.equal(c.draft?.time, null);
    });
  });

  describe("cancel", () => {
    it("English: the only changeable visit goes straight to a preview; submit keeps the visit", () => {
      const h = harness();
      let c = send(h, newConversation(), "Cancel Riya's visit");
      const pv = body(c, "preview").preview;
      assert.equal(pv.kind, "cancel");
      assert.deepEqual(pv.input, { kind: "cancel", visitId: "svis-6", reason: undefined });
      c = act(h, c, { type: "submit", messageId: last(c).id, reason: "  Travelling  " });
      const sub = body(c, "submitted");
      assert.doesNotMatch(sub.text, DONE_WORDS);
      const req = h.store.getSnapshot().requests.find((r) => r.id === sub.requestId)!;
      assert.equal(req.reason, "Travelling");
      assert.equal(h.store.getSnapshot().visits.find((v) => v.id === "svis-6")!.status, "scheduled");
      // A second request for the same visit is not offered.
      assert.match(body(send(h, c, "Cancel Riya's visit"), "text").text, /no upcoming scheduled visit/);
    });
    it("Hindi: confirms the sound-alike name, then previews in Hindi", () => {
      const h = harness();
      let c = send(h, newConversation(), "रिया शर्मा का अपॉइंटमेंट रद्द करो");
      assert.equal(body(c, "choices").text, R.didYouMeanPatient.hi);
      c = choose(h, c, "Riya Sharma");
      const pv = body(c, "preview");
      assert.match(pv.text, /एडमिन की मंज़ूरी तक/);
      c = act(h, c, { type: "submit", messageId: last(c).id });
      assert.doesNotMatch(body(c, "submitted").text, DONE_WORDS);
    });
    it("a reason in the message is carried to the request", () => {
      const h = harness();
      let c = send(h, newConversation(), "cancel riya's visit because she is travelling");
      assert.equal(body(c, "preview").preview.reason, "she is travelling");
      c = act(h, c, { type: "submit", messageId: last(c).id });
      const req = h.store.getSnapshot().requests.find((r) => r.id === body(c, "submitted").requestId)!;
      assert.equal(req.reason, "she is travelling");
    });
    it("a patient with no changeable visit is told so", () => {
      const h = harness();
      assert.match(body(send(h, newConversation(), "cancel Rahul's visit"), "text").text, /no upcoming scheduled visit/);
    });
  });

  describe("reschedule", () => {
    it("English: previews the old and new time", () => {
      const h = harness();
      const pv = body(send(h, newConversation(), "Move Vikram's visit to saturday at 3pm"), "preview").preview;
      assert.equal(pv.kind, "reschedule");
      assert.deepEqual(pv.current, { date: MON, startTime: "11:00" });
      assert.deepEqual(pv.requested, { date: SAT, startTime: "15:00" });
    });
    it("the visit's own time is refused as the same time", () => {
      const h = harness();
      const b = body(send(h, newConversation(), "move vikram's visit to monday at 11am"), "slots");
      assert.equal(b.text, refusalText("en", "SAME_TIME"));
    });
    it("Hinglish without a time lists the free slots, then previews", () => {
      const h = harness();
      let c = send(h, newConversation(), "Vikram ka time badlo shanivar ko");
      assert.equal(body(c, "slots").date, SAT);
      c = pickSlot(h, c, "15:00");
      assert.equal(body(c, "preview").preview.kind, "reschedule");
    });
  });

  describe("permissions and buttons", () => {
    it("never approves or rejects", () => {
      const h = harness(ADMIN);
      const before = h.store.getSnapshot();
      const c = send(h, newConversation(), "approve sreq-1");
      assert.equal(body(c, "text").text, R.decisionAdmin.en);
      assert.equal(h.store.getSnapshot(), before, "the store is untouched");
      assert.equal(body(send(harness(), newConversation(), "reject the request"), "text").text, R.decisionReceptionist.en);
    });
    it("an admin's own request waits for another admin", () => {
      const h = harness(ADMIN);
      let c = send(h, newConversation(), "Cancel Riya's visit");
      c = act(h, c, { type: "submit", messageId: last(c).id });
      const sub = body(c, "submitted");
      assert.match(sub.text, /another admin/);
      assert.equal(h.store.approve(sub.requestId, ADMIN).ok, false, "self-decision still refused");
      assert.equal(h.store.approve(sub.requestId, OTHER_ADMIN).ok, true);
    });
    it("buttons on older messages do nothing", () => {
      const h = harness();
      let c = send(h, newConversation(), "Book Meera with Dr Rao tomorrow at 10am");
      const previewId = last(c).id;
      c = act(h, c, { type: "discard", messageId: previewId });
      assert.equal(body(c, "text").text, R.discarded.en);
      const after = act(h, c, { type: "submit", messageId: previewId });
      assert.equal(after, c);
      assert.equal(h.submits.length, 0);
    });
    it("edit goes back to the day question", () => {
      const h = harness();
      let c = send(h, newConversation(), "Book Meera with Dr Rao tomorrow at 10am");
      c = act(h, c, { type: "edit", messageId: last(c).id });
      assert.equal(body(c, "choices").text, R.askDate.en);
    });
    it("clear starts over and keeps the language", () => {
      const h = harness();
      const c = act(h, send(h, newConversation(), "Riya ko dhundo"), { type: "clear" });
      assert.equal(c.messages.length, 0);
      assert.equal(c.language, "hinglish");
    });
    it("keeps at most 100 messages", () => {
      const h = harness();
      let c = newConversation();
      for (let i = 0; i < 70; i += 1) c = send(h, c, "hello");
      assert.equal(c.messages.length, MESSAGE_LIMIT);
    });
  });

  describe("live check and suggestions", () => {
    it("a preview's slot turns not-free when someone else takes it", () => {
      const h = harness();
      const c = send(h, newConversation(), "Book Meera with Dr Rao tomorrow at 10am");
      const preview = body(c, "preview").preview;
      assert.equal(previewStillFree(h.store.getSnapshot(), preview, NOW), true);
      const other = h.store.submit({ kind: "book", patientId: "spat-4", doctorId: "sdoc-1", date: FRI, startTime: "10:00" }, RECEPTION);
      assert.ok(other.ok);
      assert.ok(h.store.approve(other.request.id, ADMIN).ok);
      assert.equal(previewStillFree(h.store.getSnapshot(), preview, NOW), false);
    });
    for (const lang of ["en", "hinglish", "hi"] as const) {
      it(`${lang} suggestions use real sample names and are understood`, () => {
        const h = harness();
        const list = suggestions(h.store.getSnapshot(), NOW, lang);
        assert.equal(list.length, 4);
        for (const text of list) {
          const c = send(h, newConversation(lang), text);
          const b = last(c).body;
          assert.ok(!("text" in b && b.text === R.notUnderstood[lang]), `"${text}" was not understood`);
        }
      });
    }
  });

  it("every rule refusal has English, Hinglish and Hindi text", () => {
    const codes: RuleCode[] = [
      "FORBIDDEN", "NOT_FOUND", "NOT_PENDING", "EXPIRED", "VISIT_NOT_CHANGEABLE", "DUPLICATE_REQUEST",
      "SAME_TIME", "OUTSIDE_WINDOW", "SLOT_NOT_AVAILABLE", "INVALID_INPUT", "SELF_DECISION",
    ];
    for (const code of codes) {
      const texts = (["en", "hinglish", "hi"] as const).map((l) => refusalText(l, code));
      assert.ok(texts.every((t) => t.length > 0), code);
      assert.match(texts[2]!, /[\u0900-\u097F]/, `${code} Hindi is in Devanagari`);
      assert.equal(new Set(texts).size, 3, `${code} has three distinct texts`);
    }
  });

  it("every reply template exists in all three languages", () => {
    for (const [key, t] of Object.entries(R)) {
      assert.ok(t.en && t.hinglish && t.hi, key);
      assert.match(t.hi, /[\u0900-\u097F]/, `${key}.hi is in Devanagari`);
    }
  });

  it("no reply template claims a change happened", () => {
    for (const key of ["preview", "submittedReceptionist", "submittedAdmin"] as const) {
      for (const lang of ["en", "hinglish", "hi"] as const) assert.doesNotMatch(R[key][lang], DONE_WORDS, `${key}.${lang}`);
    }
  });
});
