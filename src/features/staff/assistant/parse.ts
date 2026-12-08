/* Reads one staff message for the AgentDesk AI preview (plan 36d): what it asks for, which date
and time, which names, and an optional reason. Deterministic rules only, no model.
Unclear dates and times are never guessed: "kal" and "parso" mean two days each in Hindi, and
"4 baje" can be morning or evening, so they come back as ambiguous for the assistant to ask. */
import { addDays } from "../../patients/lib/clinic-time.ts";
import { REASON_MAX } from "../lib/requests.ts";
import {
  AM_WORDS,
  DAY_AFTER_WORDS,
  DECISION_WORDS,
  DEVANAGARI_STOP,
  DOCTOR_PREFIX,
  HALF_PAST_WORDS,
  INTENT_ORDER,
  INTENT_WORDS,
  KAL_WORDS,
  MONTH_WORDS,
  NOT_NAMES,
  OCLOCK_WORDS,
  PARSO_WORDS,
  PM_WORDS,
  REASON_WORDS,
  SPECIALTY_WORDS,
  TODAY_WORDS,
  TOMORROW_WORDS,
  WEEKDAY_WORDS,
  type Intent,
} from "./lexicon.ts";
import { detectLanguage, hasAny, hasDevanagari, nfc, normalize, tokenize, type Language } from "./normalize.ts";

export type DateHint =
  | { kind: "date"; date: string }
  /** "kal" (yesterday or tomorrow) or "parso" (two days either way): always confirmed. */
  | { kind: "ambiguous"; word: "kal" | "parso"; options: [string, string] }
  /** A written date that has already gone. Never moved to next year. */
  | { kind: "past"; date: string }
  | { kind: "invalid" };

export type TimeHint =
  | { kind: "time"; time: string }
  /** An hour without morning or evening: both readings, morning first. */
  | { kind: "ambiguous"; options: [string, string] }
  | { kind: "invalid" };

export type Parsed = {
  language: Language | null;
  intent: Intent | null;
  /** The message asks to approve or reject: the assistant never does that. */
  decision: boolean;
  date: DateHint | null;
  time: TimeHint | null;
  /** Words that may be a patient's (or doctor's) name, in order. */
  nameTokens: string[];
  /** Words written after "Dr" / "डॉक्टर". */
  doctorTokens: string[];
  /** A specialization from the sample data's wording, e.g. "Dermatology". */
  specialty: string | null;
  reason: string | null;
};

export type ParseResult = { ok: true; parsed: Parsed } | { ok: false; reason: "empty" | "too_long" };

/* ---- Intent ------------------------------------------------------------------------------------ */

export function detectIntent(plain: string): Intent | null {
  return INTENT_ORDER.find((intent) => hasAny(plain, INTENT_WORDS[intent], true)) ?? null;
}

export function asksForDecision(plain: string): boolean {
  return hasAny(plain, DECISION_WORDS, true);
}

/* ---- Dates ------------------------------------------------------------------------------------- */

function validDate(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

const MONTH_ALTERNATION = MONTH_WORDS.flat()
  .map(nfc)
  .sort((a, b) => b.length - a.length)
  .join("|");
const DAY_MONTH_RE = new RegExp(`(?:^| )(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${MONTH_ALTERNATION})(?: (\\d{4}))?(?= |$)`);
const MONTH_DAY_RE = new RegExp(`(?:^| )(${MONTH_ALTERNATION}) (\\d{1,2})(?:st|nd|rd|th)?(?: (\\d{4}))?(?= |$)`);

function monthIndex(word: string): number {
  return MONTH_WORDS.findIndex((names) => names.map(nfc).includes(word)) + 1;
}

function written(y: number, m: number, d: number, today: string): DateHint {
  const date = validDate(y, m, d);
  if (!date) return { kind: "invalid" };
  return date < today ? { kind: "past", date } : { kind: "date", date };
}

/** The date in a message, relative to the clinic's `today` (YYYY-MM-DD). */
export function parseDate(plain: string, today: string): DateHint | null {
  const year = Number(today.slice(0, 4));

  const iso = plain.match(/(?:^| )(\d{4})-(\d{1,2})-(\d{1,2})(?= |$)/);
  if (iso) return written(Number(iso[1]), Number(iso[2]), Number(iso[3]), today);

  // Day first, as written in India: 5/12 is 5 December.
  const dm = plain.match(/(?:^| )(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?(?= |$)/);
  if (dm) {
    const y = dm[3] ? (dm[3].length === 2 ? 2000 + Number(dm[3]) : Number(dm[3])) : year;
    return written(y, Number(dm[2]), Number(dm[1]), today);
  }

  const dayMonth = plain.match(DAY_MONTH_RE);
  if (dayMonth) return written(dayMonth[3] ? Number(dayMonth[3]) : year, monthIndex(dayMonth[2]!), Number(dayMonth[1]), today);
  const monthDay = plain.match(MONTH_DAY_RE);
  if (monthDay) return written(monthDay[3] ? Number(monthDay[3]) : year, monthIndex(monthDay[1]!), Number(monthDay[2]), today);

  if (hasAny(plain, DAY_AFTER_WORDS)) return { kind: "date", date: addDays(today, 2) };
  if (hasAny(plain, TOMORROW_WORDS)) return { kind: "date", date: addDays(today, 1) };
  if (hasAny(plain, TODAY_WORDS)) return { kind: "date", date: today };
  if (hasAny(plain, PARSO_WORDS)) return { kind: "ambiguous", word: "parso", options: [addDays(today, 2), addDays(today, -2)] };
  if (hasAny(plain, KAL_WORDS)) return { kind: "ambiguous", word: "kal", options: [addDays(today, 1), addDays(today, -1)] };

  // A weekday means its next occurrence after today ("Monday" said on a Monday is next week).
  const day = WEEKDAY_WORDS.findIndex((w) => hasAny(plain, w));
  if (day >= 0) {
    const ahead = (day - weekday(today) + 7) % 7 || 7;
    return { kind: "date", date: addDays(today, ahead) };
  }
  return null;
}

/* ---- Times ------------------------------------------------------------------------------------- */

function hhmm(h: number, m: number): string {
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function withMeridiem(h: number, m: number, meridiem: "am" | "pm"): TimeHint {
  if (h < 1 || h > 12) return h >= 13 && h <= 23 && meridiem === "pm" ? { kind: "time", time: hhmm(h, m) } : { kind: "invalid" };
  const hour = meridiem === "am" ? h % 12 : (h % 12) + 12;
  return { kind: "time", time: hhmm(hour, m) };
}

function fromHour(h: number, m: number, meridiem: "am" | "pm" | null, padded = false): TimeHint {
  if (h > 23 || m > 59) return { kind: "invalid" };
  if (meridiem) return withMeridiem(h, m, meridiem);
  if (h >= 13 || h === 0 || padded) return { kind: "time", time: hhmm(h, m) };
  return { kind: "ambiguous", options: [hhmm(h % 12, m), hhmm((h % 12) + 12, m)] };
}

function meridiemWord(plain: string): "am" | "pm" | null {
  if (hasAny(plain, PM_WORDS)) return "pm";
  if (hasAny(plain, AM_WORDS)) return "am";
  return null;
}

const OCLOCK = [...OCLOCK_WORDS.latin, ...OCLOCK_WORDS.devanagari].map(nfc).join("|");
const HALF = [...HALF_PAST_WORDS.latin, ...HALF_PAST_WORDS.devanagari].map(nfc).join("|");

/**
 * The time in a message. "4pm", "4:30 pm", "शाम 4 बजे" and "16:00" are definite; "4 baje",
 * "at 4" and "4:30" are ambiguous. A zero-padded 24-hour time ("09:00") is read as written.
 */
export function parseTime(plain: string): TimeHint | null {
  if (/(?:^| )(?:noon|midday)(?= |$)/.test(plain)) return { kind: "time", time: "12:00" };

  const explicit = plain.match(/(?:^| |@)(\d{1,2})(?:[:.](\d{2}))? ?(am|pm|a\.m|p\.m)(?= |$)/);
  if (explicit) {
    const h = Number(explicit[1]);
    const m = Number(explicit[2] ?? 0);
    if (m > 59) return { kind: "invalid" };
    return withMeridiem(h, m, explicit[3]!.startsWith("a") ? "am" : "pm");
  }

  const meridiem = meridiemWord(plain);

  const half = plain.match(new RegExp(`(?:^| )(?:${HALF}) (\\d{1,2})(?= |$)`));
  if (half) return fromHour(Number(half[1]), 30, meridiem);

  const colon = plain.match(/(?:^| |@)(\d{1,2}):(\d{2})(?= |$)/);
  if (colon) return fromHour(Number(colon[1]), Number(colon[2]), meridiem, colon[1]!.length === 2 && colon[1]!.startsWith("0"));

  const oclock = plain.match(new RegExp(`(?:^| )(\\d{1,2}) (?:${OCLOCK})(?= |$)`));
  if (oclock) return fromHour(Number(oclock[1]), 0, meridiem);

  const at = plain.match(/(?:^| )(?:at|@) ?(\d{1,2})(?= |$)/);
  if (at) return fromHour(Number(at[1]), 0, meridiem);

  return null;
}

/* ---- Names, specialty, reason ------------------------------------------------------------------ */

function phraseWords(lists: readonly (readonly string[])[]): string[] {
  return lists.flat().flatMap((w) => w.split(" "));
}

/** Every Latin lexicon word: none of them is read as a name. */
const LEXICON_LATIN = new Set(
  phraseWords([
    ...Object.values(INTENT_WORDS).map((w) => w.latin),
    DECISION_WORDS.latin,
    ...WEEKDAY_WORDS.map((w) => w.latin),
    ...MONTH_WORDS,
    AM_WORDS.latin,
    PM_WORDS.latin,
    OCLOCK_WORDS.latin,
    HALF_PAST_WORDS.latin,
    TODAY_WORDS.latin,
    TOMORROW_WORDS.latin,
    DAY_AFTER_WORDS.latin,
    KAL_WORDS.latin,
    PARSO_WORDS.latin,
    ...Object.values(SPECIALTY_WORDS),
    DOCTOR_PREFIX.latin,
    ["noon", "midday", "reason"],
  ]),
);

/** Devanagari lexicon words: a token containing one of them is not a name. */
const LEXICON_DEVANAGARI = [
  ...Object.values(INTENT_WORDS).flatMap((w) => w.devanagari),
  ...DECISION_WORDS.devanagari,
  ...WEEKDAY_WORDS.flatMap((w) => w.devanagari),
  ...MONTH_WORDS.flat().filter(hasDevanagari),
  ...AM_WORDS.devanagari,
  ...PM_WORDS.devanagari,
  ...OCLOCK_WORDS.devanagari,
  ...HALF_PAST_WORDS.devanagari,
  ...TODAY_WORDS.devanagari,
  ...KAL_WORDS.devanagari,
  ...PARSO_WORDS.devanagari,
  ...Object.values(SPECIALTY_WORDS).flat().filter(hasDevanagari),
].flatMap((w) => nfc(w).split(" "));

function isNameLike(token: string): boolean {
  if (token.length < 2 || /\d/.test(token)) return false;
  if (hasDevanagari(token)) {
    if (!/^[\u0900-\u097F]+$/.test(token)) return false;
    return !DEVANAGARI_STOP.has(token) && !LEXICON_DEVANAGARI.some((w) => token === w || (w.length > 2 && token.includes(w)));
  }
  if (!/^[a-z][a-z'-]*$/.test(token)) return false;
  return !NOT_NAMES.has(token) && !LEXICON_LATIN.has(token);
}

const DOCTOR_WORDS = new Set([...DOCTOR_PREFIX.latin, ...DOCTOR_PREFIX.devanagari].map(nfc));

/** Name-like words, split into those after "Dr" (up to two) and the rest. */
export function nameTokens(tokens: readonly string[]): { names: string[]; doctor: string[] } {
  const names: string[] = [];
  const doctor: string[] = [];
  let afterDoctor = 0;
  for (const token of tokens) {
    if (DOCTOR_WORDS.has(token)) {
      afterDoctor = 2;
      continue;
    }
    const nameLike = isNameLike(token);
    if (afterDoctor > 0 && nameLike) {
      doctor.push(token);
      afterDoctor -= 1;
      continue;
    }
    afterDoctor = 0;
    if (nameLike) names.push(token);
  }
  return { names, doctor };
}

export function parseSpecialty(plain: string): string | null {
  for (const [specialty, words] of Object.entries(SPECIALTY_WORDS)) {
    const latin = words.filter((w) => !hasDevanagari(w));
    const devanagari = words.filter(hasDevanagari);
    if (hasAny(plain, { latin, devanagari }, true)) return specialty;
  }
  return null;
}

/** Splits off "… because <reason>". The reason keeps the staff member's own wording and case. */
export function splitReason(raw: string): { head: string; reason: string | null } {
  const lower = raw.toLowerCase();
  let at = -1;
  let word = "";
  for (const w of REASON_WORDS) {
    const i = hasDevanagari(w) ? lower.indexOf(nfc(w)) : lower.search(new RegExp(`(?:^|\\s)${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    if (i >= 0 && (at < 0 || i < at)) {
      at = i;
      word = w;
    }
  }
  if (at < 0) return { head: raw, reason: null };
  const start = lower.indexOf(nfc(word), at) + nfc(word).length;
  const reason = raw.slice(start).replace(/^[\s:,-]+/, "").trim().slice(0, REASON_MAX);
  return { head: raw.slice(0, at).trim(), reason: reason.length > 0 ? reason : null };
}

/* ---- Whole message ------------------------------------------------------------------------------ */

export function parseMessage(input: string, today: string): ParseResult {
  const norm = normalize(input);
  if (!norm.ok) return norm;
  const { head, reason } = splitReason(norm.raw);
  const plain = tokenize(head.toLowerCase()).join(" ");
  const { names, doctor } = nameTokens(plain.length > 0 ? plain.split(" ") : []);
  return {
    ok: true,
    parsed: {
      language: detectLanguage(norm.raw),
      intent: detectIntent(plain),
      decision: asksForDecision(plain),
      date: parseDate(plain, today),
      time: parseTime(plain),
      nameTokens: names,
      doctorTokens: doctor,
      specialty: parseSpecialty(plain),
      reason,
    },
  };
}
