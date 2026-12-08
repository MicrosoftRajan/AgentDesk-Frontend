/* The AgentDesk AI preview's conversation engine (plan 36d). Deterministic, no model.
- It handles five operations: find a patient, check free times, and prepare booking, reschedule
  and cancellation requests.
- Patients, doctors, visits and free times come only from the staff sample store passed in `ctx`.
- Book, reschedule and cancel end in a preview; only an explicit Submit calls `ctx.submit`, which
  creates a *pending* request. Nothing is ever described as done, and there is no approve command.
- Unclear names, dates ("kal", "parso") and times ("4 baje") are always asked about.
The conversation lives in memory only (the UI keeps it per user and role, for this session). */
import { clinicNow } from "../../patients/lib/clinic-time.ts";
import { hasStarted, sampleSlots, type Refusal } from "../demo/rules.ts";
import { inBookingWindow } from "../demo/slots.ts";
import type { ActionResult } from "../demo/store.ts";
import type { Actor, RequestInput, RequestKind, SampleDoctor, SamplePatient, Slot, StaffDemoState } from "../demo/types.ts";
import { REASON_MAX, eligibleVisits, rescheduleSlots } from "../lib/requests.ts";
import type { Intent } from "./lexicon.ts";
import { matchDoctors, matchNames, plainName, type Match } from "./match.ts";
import type { Language } from "./normalize.ts";
import { parseMessage, type DateHint, type Parsed, type TimeHint } from "./parse.ts";
import { dayLabel, decisionReply, kindLabel, refusalText, reply, timeLabel } from "./replies.ts";

/* ---- Shapes ------------------------------------------------------------------------------------ */

export type Pick =
  | { field: "patient"; id: string }
  | { field: "doctor"; id: string }
  | { field: "visit"; id: string }
  | { field: "date"; date: string }
  | { field: "otherDate" }
  | { field: "time"; time: string }
  | { field: "slot"; doctorId: string; date: string; time: string };

export type Choice = { label: string; pick: Pick };

export type PatientCard = {
  patientId: string;
  name: string;
  dateOfBirth: string;
  visits: { visitId: string; label: string }[];
};

export type Preview = {
  kind: RequestKind;
  patientName: string;
  doctorName: string;
  /** Reschedule and cancel: the visit as it is now. */
  current: { date: string; startTime: string } | null;
  /** Booking and reschedule: the time asked for. */
  requested: { date: string; startTime: string } | null;
  reason: string | null;
  input: RequestInput;
};

export type Body =
  | { type: "text"; text: string }
  | { type: "choices"; text: string; choices: Choice[] }
  | { type: "patients"; text: string; patients: PatientCard[] }
  | { type: "slots"; text: string; doctorId: string; date: string; slots: Slot[] }
  | { type: "preview"; text: string; preview: Preview }
  | { type: "submitted"; text: string; requestId: string; kind: RequestKind }
  | { type: "error"; text: string };

export type Message = { id: string; from: "staff" | "assistant"; body: Body };

type NameQuery<T> = { match: Match<T>; words: string[] };

type Draft = {
  intent: Intent;
  patientId: string | null;
  doctorId: string | null;
  visitId: string | null;
  date: string | null;
  time: string | null;
  reason: string | null;
  specialty: string | null;
  /** Unresolved input waiting to be checked or asked about. */
  patientQuery: NameQuery<SamplePatient> | null;
  doctorQuery: NameQuery<SampleDoctor> | null;
  dateHint: DateHint | null;
  timeHint: TimeHint | null;
  /** Set once the preview is shown. */
  ready: boolean;
};

export type Conversation = {
  language: Language;
  messages: Message[];
  draft: Draft | null;
  /** The one assistant message whose buttons still work (choices, slots or a preview). */
  activeId: string | null;
  seq: number;
};

export type AssistantEvent =
  | { type: "text"; text: string }
  | { type: "pick"; messageId: string; pick: Pick; label: string }
  | { type: "submit"; messageId: string; reason?: string }
  | { type: "edit"; messageId: string }
  | { type: "discard"; messageId: string }
  | { type: "clear" };

export type EngineContext = {
  state: StaffDemoState;
  now: Date;
  actor: Actor;
  /** The store's submit. Called only for an explicit Submit on the active preview. */
  submit: (input: RequestInput) => ActionResult;
};

export const MESSAGE_LIMIT = 100;
const MAX_CHOICES = 6;
/** A whole day of a 15-minute doctor fits (28 slots); the UI groups them by morning and afternoon. */
const MAX_SLOTS = 48;

export function newConversation(language: Language = "en"): Conversation {
  return { language, messages: [], draft: null, activeId: null, seq: 1 };
}

/* ---- Small helpers ----------------------------------------------------------------------------- */

function emptyDraft(intent: Intent): Draft {
  return {
    intent,
    patientId: null,
    doctorId: null,
    visitId: null,
    date: null,
    time: null,
    reason: null,
    specialty: null,
    patientQuery: null,
    doctorQuery: null,
    dateHint: null,
    timeHint: null,
    ready: false,
  };
}

function push(c: Conversation, from: Message["from"], body: Body, interactive = false): Conversation {
  const id = `m${c.seq}`;
  const messages = [...c.messages, { id, from, body }].slice(-MESSAGE_LIMIT);
  const activeId = from === "assistant" ? (interactive ? id : null) : c.activeId;
  return { ...c, messages, activeId, seq: c.seq + 1 };
}

const say = (c: Conversation, body: Body, interactive = false) => push(c, "assistant", body, interactive);

function today(ctx: EngineContext): string {
  return clinicNow(ctx.now).date;
}

function patientOf(ctx: EngineContext, id: string | null) {
  return id ? ctx.state.patients.find((p) => p.id === id) : undefined;
}

function doctorOf(ctx: EngineContext, id: string | null) {
  return id ? ctx.state.doctors.find((d) => d.id === id) : undefined;
}

function visitOf(ctx: EngineContext, id: string | null) {
  return id ? ctx.state.visits.find((v) => v.id === id) : undefined;
}

function needsPatient(intent: Intent): boolean {
  return intent !== "check_availability";
}

function visitLabel(ctx: EngineContext, lang: Language, visitId: string): string {
  const v = visitOf(ctx, visitId);
  if (!v) return visitId;
  return `${doctorOf(ctx, v.doctorId)?.fullName ?? "—"} · ${dayLabel(lang, v.date, today(ctx))} · ${timeLabel(v.startTime)}`;
}

/** Free times for the draft: a reschedule keeps the visit's doctor and ignores its own slot. */
function slotsFor(ctx: EngineContext, d: Draft, date: string): Slot[] {
  const visit = visitOf(ctx, d.visitId);
  if (d.intent === "reschedule" && visit) return rescheduleSlots(ctx.state, visit, date, ctx.now);
  return d.doctorId ? sampleSlots(ctx.state, d.doctorId, date, ctx.now) : [];
}

/** The next days (up to six) that have a free time for the draft's doctor. */
function openDays(ctx: EngineContext, d: Draft): string[] {
  const days: string[] = [];
  const start = today(ctx);
  for (let i = 0; i <= 30 && days.length < MAX_CHOICES; i += 1) {
    const date = new Date(`${start}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + i);
    const iso = date.toISOString().slice(0, 10);
    if (slotsFor(ctx, d, iso).length > 0) days.push(iso);
  }
  return days;
}

/* ---- Asking ------------------------------------------------------------------------------------ */

function askPatients(c: Conversation, text: string, patients: readonly SamplePatient[]): Conversation {
  const choices = patients.slice(0, MAX_CHOICES).map((p) => ({ label: p.fullName, pick: { field: "patient", id: p.id } as Pick }));
  return say(c, { type: "choices", text, choices }, true);
}

function askDoctors(c: Conversation, text: string, doctors: readonly SampleDoctor[]): Conversation {
  const choices = doctors
    .slice(0, MAX_CHOICES)
    .map((d) => ({ label: `${d.fullName} · ${d.specialization}`, pick: { field: "doctor", id: d.id } as Pick }));
  return say(c, { type: "choices", text, choices }, true);
}

function askDate(c: Conversation, ctx: EngineContext, d: Draft, lead?: string): Conversation {
  const lang = c.language;
  const days = openDays(ctx, d);
  const text = [lead, reply(lang, "askDate")].filter(Boolean).join(" ");
  const choices = days.map((date) => ({ label: dayLabel(lang, date, today(ctx)), pick: { field: "date", date } as Pick }));
  return say(c, { type: "choices", text, choices }, true);
}

function showSlots(c: Conversation, ctx: EngineContext, d: Draft, date: string, text: string): Conversation {
  const slots = slotsFor(ctx, d, date).slice(0, MAX_SLOTS);
  const doctorId = d.doctorId ?? visitOf(ctx, d.visitId)?.doctorId ?? "";
  return say(c, { type: "slots", text, doctorId, date, slots }, true);
}

/* ---- Moving a draft forward -------------------------------------------------------------------- */

function withDraft(c: Conversation, draft: Draft | null): Conversation {
  return { ...c, draft };
}

function resolvePatient(c: Conversation, ctx: EngineContext, d: Draft): Conversation | Draft {
  const lang = c.language;
  const q = d.patientQuery;
  if (q) {
    const next = { ...d, patientQuery: null };
    if (q.match.kind === "one" && q.match.sure) return { ...next, patientId: q.match.item.id, visitId: null };
    const keep = withDraft(c, next);
    if (q.match.kind === "one") return askPatients(keep, reply(lang, "didYouMeanPatient"), [q.match.item]);
    if (q.match.kind === "many") {
      return askPatients(keep, reply(lang, q.match.sure ? "pickPatient" : "didYouMeanPatient"), q.match.items);
    }
    if (!d.patientId) return askPatients(keep, reply(lang, "patientNotFound", { name: q.words.join(" ") }), ctx.state.patients);
  }
  if (!d.patientId) return askPatients(withDraft(c, d), reply(lang, "askPatient"), ctx.state.patients);
  return d;
}

function resolveDoctor(c: Conversation, ctx: EngineContext, d: Draft): Conversation | Draft {
  const lang = c.language;
  const q = d.doctorQuery;
  if (q) {
    const next = { ...d, doctorQuery: null };
    if (q.match.kind === "one" && q.match.sure) return { ...next, doctorId: q.match.item.id };
    const keep = withDraft(c, next);
    if (q.match.kind === "one") return askDoctors(keep, reply(lang, "didYouMeanDoctor"), [q.match.item]);
    if (q.match.kind === "many") return askDoctors(keep, reply(lang, q.match.sure ? "askDoctor" : "didYouMeanDoctor"), q.match.items);
    if (!d.doctorId) return askDoctors(keep, reply(lang, "doctorNotFound"), ctx.state.doctors);
  }
  if (!d.doctorId && d.specialty) {
    const m = matchDoctors(ctx.state, [], d.specialty).match;
    if (m.kind === "one") return { ...d, doctorId: m.item.id };
    if (m.kind === "many") return askDoctors(withDraft(c, d), reply(lang, "askDoctor"), m.items);
  }
  if (!d.doctorId) return askDoctors(withDraft(c, d), reply(lang, "askDoctor"), ctx.state.doctors);
  return d;
}

function resolveVisit(c: Conversation, ctx: EngineContext, d: Draft): Conversation | Draft {
  const lang = c.language;
  if (d.visitId) return d;
  const mine = eligibleVisits(ctx.state, ctx.now).filter((v) => v.visit.patientId === d.patientId);
  let pool = mine;
  if (d.doctorId && pool.some((v) => v.visit.doctorId === d.doctorId)) pool = pool.filter((v) => v.visit.doctorId === d.doctorId);
  // For a cancellation, a date names the visit; for a reschedule it is the new day.
  if (d.intent === "cancel" && d.dateHint?.kind === "date") {
    const date = d.dateHint.date;
    if (pool.some((v) => v.visit.date === date)) pool = pool.filter((v) => v.visit.date === date);
  }
  const name = patientOf(ctx, d.patientId)?.fullName ?? "";
  if (pool.length === 0) return say(withDraft(c, null), { type: "text", text: reply(lang, "noVisits", { name }) });
  const next: Draft = d.intent === "cancel" ? { ...d, dateHint: null, timeHint: null } : d;
  if (pool.length === 1) return { ...next, visitId: pool[0]!.visit.id, doctorId: pool[0]!.visit.doctorId };
  const choices = pool
    .slice(0, MAX_CHOICES)
    .map((v) => ({ label: visitLabel(ctx, lang, v.visit.id), pick: { field: "visit", id: v.visit.id } as Pick }));
  return say(withDraft(c, next), { type: "choices", text: reply(lang, "askVisit"), choices }, true);
}

function resolveDate(c: Conversation, ctx: EngineContext, d: Draft): Conversation | Draft {
  const lang = c.language;
  const hint = d.dateHint;
  const t = today(ctx);
  if (!hint) return d.date ? d : askDate(withDraft(c, d), ctx, d);
  const next: Draft = { ...d, dateHint: null };
  if (hint.kind === "ambiguous") {
    const word = lang === "hi" ? (hint.word === "kal" ? "कल" : "परसों") : hint.word;
    const choices: Choice[] = hint.options
      .filter((date) => date >= t)
      .map((date) => ({ label: dayLabel(lang, date, t), pick: { field: "date", date } }));
    choices.push({ label: reply(lang, "optionOther"), pick: { field: "otherDate" } });
    return say(withDraft(c, { ...next, date: null }), { type: "choices", text: reply(lang, "confirmKal", { word }), choices }, true);
  }
  if (hint.kind === "past") return askDate(withDraft(c, { ...next, date: null }), ctx, next, reply(lang, "datePassed", { day: dayLabel(lang, hint.date, t) }));
  if (hint.kind === "invalid") return askDate(withDraft(c, { ...next, date: null }), ctx, next, reply(lang, "dateInvalid"));
  if (!inBookingWindow(hint.date, ctx.now)) {
    return askDate(withDraft(c, { ...next, date: null }), ctx, next, refusalText(lang, "OUTSIDE_WINDOW"));
  }
  return { ...next, date: hint.date };
}

function resolveTime(c: Conversation, ctx: EngineContext, d: Draft & { date: string }): Conversation | Draft {
  const lang = c.language;
  const hint = d.timeHint;
  const t = today(ctx);
  const doctor = doctorOf(ctx, d.doctorId)?.fullName ?? "";
  const day = dayLabel(lang, d.date, t);
  const slots = slotsFor(ctx, d, d.date);
  if (slots.length === 0) {
    return askDate(withDraft(c, { ...d, date: null, time: null, timeHint: null }), ctx, d, reply(lang, "noSlots", { doctor, day }));
  }
  if (!hint && !d.time) {
    if (d.intent === "check_availability") {
      const text = `${reply(lang, "freeSlots", { doctor, day })} ${reply(lang, "pickSlotToBook")}`;
      return showSlots(withDraft(c, d), ctx, d, d.date, text);
    }
    return showSlots(withDraft(c, d), ctx, d, d.date, `${reply(lang, "freeSlots", { doctor, day })} ${reply(lang, "askTime")}`);
  }
  const next: Draft = { ...d, timeHint: null };
  if (hint?.kind === "ambiguous") {
    const [am, pm] = hint.options;
    const choices: Choice[] = [
      { label: `${reply(lang, "morning")} · ${timeLabel(am)}`, pick: { field: "time", time: am } },
      { label: `${reply(lang, "evening")} · ${timeLabel(pm)}`, pick: { field: "time", time: pm } },
    ];
    return say(withDraft(c, { ...next, time: null }), { type: "choices", text: reply(lang, "confirmMeridiem"), choices }, true);
  }
  if (hint?.kind === "invalid") return showSlots(withDraft(c, { ...next, time: null }), ctx, next, d.date, reply(lang, "timeInvalid"));
  const time = hint?.kind === "time" ? hint.time : d.time!;
  const visit = visitOf(ctx, d.visitId);
  if (d.intent === "reschedule" && visit && visit.date === d.date && visit.startTime === time) {
    return showSlots(withDraft(c, { ...next, time: null }), ctx, next, d.date, refusalText(lang, "SAME_TIME"));
  }
  if (!slots.some((s) => s.startTime === time)) {
    return showSlots(withDraft(c, { ...next, time: null }), ctx, next, d.date, reply(lang, "timeTaken", { time: timeLabel(time), doctor, day }));
  }
  if (d.intent === "check_availability") {
    const text = `${reply(lang, "timeFree", { time: timeLabel(time), doctor, day })} ${reply(lang, "pickSlotToBook")}`;
    const only = { ...next, time: null };
    return say(withDraft(c, only), { type: "slots", text, doctorId: d.doctorId!, date: d.date, slots: slots.filter((s) => s.startTime === time) }, true);
  }
  return { ...next, time };
}

function previewOf(ctx: EngineContext, d: Draft): Preview | null {
  const patient = patientOf(ctx, d.patientId);
  if (!patient) return null;
  const reason = d.reason ?? undefined;
  if (d.intent === "cancel" || d.intent === "reschedule") {
    const visit = visitOf(ctx, d.visitId);
    if (!visit) return null;
    const doctorName = doctorOf(ctx, visit.doctorId)?.fullName ?? "";
    const current = { date: visit.date, startTime: visit.startTime };
    if (d.intent === "cancel") {
      return { kind: "cancel", patientName: patient.fullName, doctorName, current, requested: null, reason: d.reason, input: { kind: "cancel", visitId: visit.id, reason } };
    }
    if (!d.date || !d.time) return null;
    return {
      kind: "reschedule",
      patientName: patient.fullName,
      doctorName,
      current,
      requested: { date: d.date, startTime: d.time },
      reason: d.reason,
      input: { kind: "reschedule", visitId: visit.id, date: d.date, startTime: d.time, reason },
    };
  }
  if (d.intent === "book") {
    const doctor = doctorOf(ctx, d.doctorId);
    if (!doctor || !d.date || !d.time) return null;
    return {
      kind: "book",
      patientName: patient.fullName,
      doctorName: doctor.fullName,
      current: null,
      requested: { date: d.date, startTime: d.time },
      reason: d.reason,
      input: { kind: "book", patientId: patient.id, doctorId: doctor.id, date: d.date, startTime: d.time, reason },
    };
  }
  return null;
}

function patientCard(ctx: EngineContext, lang: Language, patient: SamplePatient): PatientCard {
  const visits = ctx.state.visits
    .filter((v) => v.patientId === patient.id && v.status === "scheduled" && !hasStarted(v, ctx.now))
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    .slice(0, 3)
    .map((v) => ({ visitId: v.id, label: visitLabel(ctx, lang, v.id) }));
  return { patientId: patient.id, name: patient.fullName, dateOfBirth: patient.dateOfBirth, visits };
}

/** Takes the draft as far as it can go, then asks for the next missing piece or shows the preview. */
function advance(c: Conversation, ctx: EngineContext, draft: Draft): Conversation {
  const lang = c.language;
  let d = draft;
  const step = (r: Conversation | Draft): r is Conversation => "messages" in r;

  if (needsPatient(d.intent)) {
    const r = resolvePatient(c, ctx, d);
    if (step(r)) return r;
    d = r;
  } else {
    d = { ...d, patientQuery: null };
  }

  if (d.intent === "find_patient") {
    const patient = patientOf(ctx, d.patientId)!;
    return say(withDraft(c, null), {
      type: "patients",
      text: reply(lang, "foundPatient", { name: patient.fullName }),
      patients: [patientCard(ctx, lang, patient)],
    });
  }

  if (d.intent === "cancel" || d.intent === "reschedule") {
    // A doctor's name only narrows down which visit is meant.
    const hint = d.doctorQuery?.match.kind === "one" ? d.doctorQuery.match.item.id : null;
    d = { ...d, doctorQuery: null, doctorId: hint ?? d.doctorId };
    const r = resolveVisit(c, ctx, d);
    if (step(r)) return r;
    d = r;
  } else {
    const r = resolveDoctor(c, ctx, d);
    if (step(r)) return r;
    d = r;
  }

  if (d.intent !== "cancel") {
    const rd = resolveDate(c, ctx, d);
    if (step(rd)) return rd;
    d = rd;
    if (!d.date) return askDate(withDraft(c, d), ctx, d);
    const rt = resolveTime(c, ctx, d as Draft & { date: string });
    if (step(rt)) return rt;
    d = rt;
  }

  const preview = previewOf(ctx, d);
  if (!preview) return say(withDraft(c, d), { type: "text", text: reply(lang, "notUnderstood") });
  const kind = kindLabel(lang, preview.kind);
  return say(withDraft(c, { ...d, ready: true }), { type: "preview", text: reply(lang, "preview", { kind }), preview }, true);
}

/* ---- Reading a message into a draft ------------------------------------------------------------ */

function applyParsed(ctx: EngineContext, base: Draft, p: Parsed): Draft {
  let d: Draft = { ...base, ready: false };
  const names = matchNames(ctx.state, p);
  if (needsPatient(d.intent) && p.nameTokens.length > 0) {
    // Words that only named a doctor ("book Rao") don't count as a missing patient.
    const doctorOnly = names.patient.kind === "none" && names.doctor.kind !== "none" && p.doctorTokens.length === 0;
    if (!doctorOnly) d = { ...d, patientQuery: { match: names.patient, words: p.nameTokens } };
  }
  if (p.doctorTokens.length > 0 || names.doctor.kind !== "none") d = { ...d, doctorQuery: { match: names.doctor, words: p.doctorTokens } };
  if (p.specialty) d = { ...d, specialty: p.specialty };
  if (p.date) {
    // A new day re-checks a time already chosen.
    const carry: TimeHint | null = !p.time && d.time ? { kind: "time", time: d.time } : d.timeHint;
    d = { ...d, dateHint: p.date, date: null, time: null, timeHint: carry };
  }
  if (p.time) d = { ...d, timeHint: p.time, time: null };
  if (p.reason) d = { ...d, reason: p.reason };
  return d;
}

function onText(c0: Conversation, ctx: EngineContext, text: string): Conversation {
  const parsed = parseMessage(text, today(ctx));
  if (!parsed.ok) {
    if (parsed.reason === "empty") return c0;
    return say(c0, { type: "error", text: reply(c0.language, "tooLong") });
  }
  const p = parsed.parsed;
  const language = p.language ?? c0.language;
  // The typed text stays in this in-memory conversation only.
  let c = push({ ...c0, language }, "staff", { type: "text", text: text.trim() });

  // Replies that don't move the draft keep the open question's buttons working.
  const keepActive = (next: Conversation): Conversation => ({ ...next, activeId: c0.activeId });

  if (p.decision) return keepActive(say(c, { type: "text", text: decisionReply(language, ctx.actor.role) }));

  let intent = p.intent;
  if (!intent && !c.draft) {
    // A bare name is a lookup only when it matches someone; anything else isn't guessed at.
    const names = matchNames(ctx.state, p);
    if (p.doctorTokens.length > 0 || p.specialty) intent = "check_availability";
    else if (names.patient.kind !== "none") intent = "find_patient";
    else if (names.doctor.kind !== "none") intent = "check_availability";
  }

  let base: Draft;
  if (intent && (!c.draft || c.draft.intent !== intent)) {
    // A new operation. Carry a chosen patient over when the staff member switches mid-way.
    base = emptyDraft(intent);
    if (c.draft?.patientId && needsPatient(intent)) base.patientId = c.draft.patientId;
    // "Is Dr Rao free tomorrow?" then "book it for Riya": keep the doctor and day.
    if (c.draft?.intent === "check_availability" && intent === "book") {
      base = { ...base, doctorId: c.draft.doctorId, date: c.draft.date, specialty: c.draft.specialty };
    }
  } else if (c.draft) {
    base = c.draft;
    const nothing = !p.date && !p.time && p.nameTokens.length === 0 && p.doctorTokens.length === 0 && !p.specialty && !p.reason;
    if (nothing) return keepActive(say(c, { type: "text", text: reply(language, "notUnderstood") }));
  } else {
    return say(c, { type: "text", text: reply(language, "notUnderstood") });
  }
  return advance(c, ctx, applyParsed(ctx, base, p));
}

/* ---- Buttons ----------------------------------------------------------------------------------- */

function onPick(c0: Conversation, ctx: EngineContext, pick: Pick, label: string): Conversation {
  const lang = c0.language;
  const c = push(c0, "staff", { type: "text", text: label });
  const notFound = () => say(withDraft(c, c.draft), { type: "error", text: refusalText(lang, "NOT_FOUND") });
  let d = c.draft ?? emptyDraft("find_patient");

  switch (pick.field) {
    case "patient":
      if (!patientOf(ctx, pick.id)) return notFound();
      d = { ...d, patientId: pick.id, patientQuery: null, visitId: d.patientId === pick.id ? d.visitId : null };
      break;
    case "doctor":
      if (!doctorOf(ctx, pick.id)) return notFound();
      d = { ...d, doctorId: pick.id, doctorQuery: null };
      break;
    case "visit": {
      const ok = eligibleVisits(ctx.state, ctx.now).some((v) => v.visit.id === pick.id && v.visit.patientId === d.patientId);
      if (!ok) return say(withDraft(c, d), { type: "error", text: refusalText(lang, "VISIT_NOT_CHANGEABLE") });
      d = { ...d, visitId: pick.id, doctorId: visitOf(ctx, pick.id)!.doctorId };
      break;
    }
    case "date":
      d = { ...d, dateHint: { kind: "date", date: pick.date }, date: null, time: null };
      break;
    case "otherDate":
      return askDate(withDraft(c, { ...d, dateHint: null, date: null }), ctx, d);
    case "time":
      d = { ...d, timeHint: { kind: "time", time: pick.time }, time: null };
      break;
    case "slot":
      if (!doctorOf(ctx, pick.doctorId)) return notFound();
      if (d.intent === "check_availability") d = { ...emptyDraft("book"), doctorId: pick.doctorId };
      if (d.intent === "book") d = { ...d, doctorId: pick.doctorId };
      d = { ...d, date: pick.date, dateHint: null, time: null, timeHint: { kind: "time", time: pick.time } };
      break;
  }
  return advance(c, ctx, { ...d, ready: false });
}

function onSubmit(c: Conversation, ctx: EngineContext, reasonInput: string | undefined): Conversation {
  const lang = c.language;
  const d = c.draft;
  const preview = d?.ready ? previewOf(ctx, d) : null;
  if (!d || !preview) return say(c, { type: "error", text: reply(lang, "nothingToSubmit") });
  const typed = reasonInput?.trim().slice(0, REASON_MAX);
  const reason = typed && typed.length > 0 ? typed : (d.reason ?? undefined);
  const result = ctx.submit({ ...preview.input, reason } as RequestInput);
  if (result.ok) {
    const kind = kindLabel(lang, preview.kind);
    const text = reply(lang, ctx.actor.role === "admin" ? "submittedAdmin" : "submittedReceptionist", { kind });
    return say(withDraft(c, null), { type: "submitted", text, requestId: result.request.id, kind: preview.kind });
  }
  return onRefused(c, ctx, d, result);
}

function onRefused(c: Conversation, ctx: EngineContext, d: Draft, refusal: Refusal): Conversation {
  const lang = c.language;
  const why = refusalText(lang, refusal.code);
  if (refusal.code === "SLOT_NOT_AVAILABLE" && d.date) {
    const retry = { ...d, time: null, timeHint: null, ready: false };
    return showSlots(withDraft(c, retry), ctx, retry, d.date, reply(lang, "notSent", { why }));
  }
  return say(withDraft(c, null), { type: "error", text: reply(lang, "notSent", { why }) });
}

/* ---- Entry point ------------------------------------------------------------------------------- */

/**
 * The next conversation after an event. Pure apart from `ctx.submit`, which runs only for a Submit
 * on the active preview. Buttons on older messages are ignored.
 */
export function respond(c: Conversation, event: AssistantEvent, ctx: EngineContext): Conversation {
  switch (event.type) {
    case "clear":
      return newConversation(c.language);
    case "text":
      return onText(c, ctx, event.text);
    case "pick":
      if (event.messageId !== c.activeId) return c;
      return onPick(c, ctx, event.pick, event.label);
    case "submit":
      if (event.messageId !== c.activeId) return c;
      return onSubmit(c, ctx, event.reason);
    case "edit": {
      if (event.messageId !== c.activeId || !c.draft) return c;
      const d = c.draft;
      const back: Draft =
        d.intent === "cancel" ? { ...d, visitId: null, ready: false } : { ...d, date: null, time: null, dateHint: null, timeHint: null, ready: false };
      return advance({ ...c, activeId: null }, ctx, back);
    }
    case "discard":
      if (event.messageId !== c.activeId) return c;
      return say(withDraft(c, null), { type: "text", text: reply(c.language, "discarded") });
  }
}

/** Is the preview's time still free right now? null for a cancellation. Used for the live check. */
export function previewStillFree(state: StaffDemoState, preview: Preview, now: Date): boolean | null {
  const input = preview.input;
  if (input.kind === "cancel") return null;
  if (input.kind === "book") return sampleSlots(state, input.doctorId, input.date, now).some((s) => s.startTime === input.startTime);
  const visit = state.visits.find((v) => v.id === input.visitId);
  if (!visit) return false;
  return rescheduleSlots(state, visit, input.date, now).some((s) => s.startTime === input.startTime);
}

/** Suggested first messages, built from the sample store so every name in them exists. */
export function suggestions(state: StaffDemoState, now: Date, lang: Language): string[] {
  const eligible = eligibleVisits(state, now);
  const first = eligible[0];
  const patient = first ? plainName(first.patientName) : state.patients[0] ? plainName(state.patients[0].fullName) : null;
  const other = state.patients.find((p) => !first || p.id !== first.visit.patientId);
  const doctor = state.doctors[0] ? plainName(state.doctors[0].fullName).split(" ").pop() : null;
  if (!patient || !doctor) return [];
  const second = other ? plainName(other.fullName).split(" ")[0] : patient;
  const firstName = patient.split(" ")[0];
  if (lang === "hi") {
    return [`${patient} को खोजो`, `डॉक्टर ${doctor} कल खाली हैं?`, `${second} का अपॉइंटमेंट डॉक्टर ${doctor} के साथ बुक करो`, `${firstName} का अपॉइंटमेंट रद्द करो`];
  }
  if (lang === "hinglish") {
    return [`${patient} ko dhundo`, `Dr ${doctor} kal kab free hai?`, `${second} ka appointment Dr ${doctor} ke saath book karo`, `${firstName} ka appointment cancel karo`];
  }
  return [`Find ${patient}`, `Is Dr ${doctor} free tomorrow?`, `Book ${second} with Dr ${doctor} tomorrow at 10am`, `Cancel ${firstName}'s visit`];
}
