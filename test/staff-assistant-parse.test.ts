/* AgentDesk AI preview (plan 36d), milestone 2: language handling. English, Hindi (Devanagari) and
Hinglish input; ambiguous dates and times are flagged, never guessed. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { detectLanguage, normalize, tokenize, MESSAGE_MAX } from "../src/features/staff/assistant/normalize.ts";
import {
  detectIntent,
  nameTokens,
  parseDate,
  parseMessage,
  parseTime,
  splitReason,
  type Parsed,
} from "../src/features/staff/assistant/parse.ts";
import { phoneticKey, transliterate } from "../src/features/staff/assistant/phonetic.ts";

const TODAY = "2026-12-03"; // a Thursday

function parse(text: string): Parsed {
  const r = parseMessage(text, TODAY);
  assert.ok(r.ok, `expected "${text}" to parse`);
  return r.parsed;
}

describe("normalize", () => {
  it("trims, collapses spaces, lowercases and converts Devanagari digits", () => {
    const n = normalize("  Book   RIYA  ४ बजे ");
    assert.ok(n.ok);
    assert.equal(n.text, "book riya 4 बजे");
    assert.equal(n.raw, "Book RIYA 4 बजे");
  });
  it("refuses empty and over-long input", () => {
    assert.deepEqual(normalize("   "), { ok: false, reason: "empty" });
    assert.deepEqual(normalize("?!"), { ok: false, reason: "empty" });
    assert.deepEqual(normalize("a".repeat(MESSAGE_MAX + 1)), { ok: false, reason: "too_long" });
    assert.ok(normalize("a".repeat(MESSAGE_MAX)).ok);
  });
  it("keeps times, dates and possessives together as words", () => {
    assert.deepEqual(tokenize("riya's visit, 5/12 at 4:30pm. dr. rao"), ["riya", "visit", "5/12", "at", "4:30pm", "dr", "rao"]);
  });
});

describe("detectLanguage", () => {
  it("reads Devanagari as Hindi", () => assert.equal(detectLanguage("रिया का अपॉइंटमेंट रद्द करो"), "hi"));
  it("reads Hinglish markers", () => {
    assert.equal(detectLanguage("Riya ka appointment cancel karo"), "hinglish");
    assert.equal(detectLanguage("kal 4 baje free hai?"), "hinglish");
  });
  it("reads English", () => assert.equal(detectLanguage("Cancel the appointment for Riya"), "en"));
  it("returns null when it cannot tell", () => {
    assert.equal(detectLanguage("Riya Sharma"), null);
    assert.equal(detectLanguage("4pm"), null);
  });
});

describe("detectIntent", () => {
  const cases: [string, string | null][] = [
    ["find patient riya", "find_patient"],
    ["riya sharma ko dhundo", "find_patient"],
    ["is dr rao free tomorrow", "check_availability"],
    ["kal dr rao kab free hai", "check_availability"],
    ["book riya with dr rao", "book"],
    ["riya ka appointment lagao", "book"],
    ["move riya's visit to friday", "reschedule"],
    ["riya ka time badlo", "reschedule"],
    ["cancel riya's visit", "cancel"],
    ["cancel the booking for riya", "cancel"],
    ["riya ka appointment radd karo", "cancel"],
    ["hello there", null],
  ];
  for (const [text, intent] of cases) it(`"${text}" → ${intent}`, () => assert.equal(detectIntent(tokenize(text).join(" ")), intent));

  it("reads Devanagari verbs with endings", () => {
    assert.equal(parse("रिया का अपॉइंटमेंट रद्द करो").intent, "cancel");
    assert.equal(parse("रिया का समय बदलना है").intent, "reschedule");
    assert.equal(parse("रिया का अपॉइंटमेंट बुक करो").intent, "book");
    assert.equal(parse("डॉक्टर राव कल खाली हैं?").intent, "check_availability");
    assert.equal(parse("मरीज़ रिया को खोजो").intent, "find_patient");
  });
  it("flags approve / reject requests", () => {
    assert.equal(parse("approve sreq-1").decision, true);
    assert.equal(parse("इसे मंज़ूर करो").decision, true);
    assert.equal(parse("book riya").decision, false);
  });
});

describe("parseDate", () => {
  const d = (text: string) => parseDate(tokenize(text).join(" "), TODAY);
  it("today and tomorrow are definite", () => {
    assert.deepEqual(d("today"), { kind: "date", date: "2026-12-03" });
    assert.deepEqual(d("aaj"), { kind: "date", date: "2026-12-03" });
    assert.deepEqual(d("आज"), { kind: "date", date: "2026-12-03" });
    assert.deepEqual(d("tomorrow"), { kind: "date", date: "2026-12-04" });
    assert.deepEqual(d("day after tomorrow"), { kind: "date", date: "2026-12-05" });
  });
  it("kal and parso are always ambiguous", () => {
    assert.deepEqual(d("kal 4 baje"), { kind: "ambiguous", word: "kal", options: ["2026-12-04", "2026-12-02"] });
    assert.deepEqual(d("कल"), { kind: "ambiguous", word: "kal", options: ["2026-12-04", "2026-12-02"] });
    assert.deepEqual(d("parso"), { kind: "ambiguous", word: "parso", options: ["2026-12-05", "2026-12-01"] });
    assert.deepEqual(d("परसों"), { kind: "ambiguous", word: "parso", options: ["2026-12-05", "2026-12-01"] });
  });
  it("a weekday is its next occurrence after today", () => {
    assert.deepEqual(d("friday"), { kind: "date", date: "2026-12-04" });
    assert.deepEqual(d("next monday"), { kind: "date", date: "2026-12-07" });
    assert.deepEqual(d("thursday"), { kind: "date", date: "2026-12-10" }, "today's weekday means next week");
    assert.deepEqual(d("shanivar ko"), { kind: "date", date: "2026-12-05" });
    assert.deepEqual(d("सोमवार"), { kind: "date", date: "2026-12-07" });
  });
  it("written dates: day-first, month names, ISO, Devanagari digits", () => {
    assert.deepEqual(d("5/12"), { kind: "date", date: "2026-12-05" });
    assert.deepEqual(d("5/12/2026"), { kind: "date", date: "2026-12-05" });
    assert.deepEqual(d("5 dec"), { kind: "date", date: "2026-12-05" });
    assert.deepEqual(d("dec 5th"), { kind: "date", date: "2026-12-05" });
    assert.deepEqual(d("5 december 2026"), { kind: "date", date: "2026-12-05" });
    assert.deepEqual(d("2026-12-05"), { kind: "date", date: "2026-12-05" });
    assert.deepEqual(parse("५ दिसंबर").date, { kind: "date", date: "2026-12-05" });
  });
  it("a past date is reported as past, never moved to next year", () => {
    assert.deepEqual(d("1 dec"), { kind: "past", date: "2026-12-01" });
    assert.deepEqual(d("5 jan"), { kind: "past", date: "2026-01-05" });
  });
  it("impossible dates are invalid", () => {
    assert.deepEqual(d("31/2"), { kind: "invalid" });
    assert.deepEqual(d("2026-13-01"), { kind: "invalid" });
  });
  it("no date → null", () => assert.equal(d("book riya"), null));
});

describe("parseTime", () => {
  const t = (text: string) => parseTime(tokenize(text).join(" "));
  it("am/pm is definite", () => {
    assert.deepEqual(t("4pm"), { kind: "time", time: "16:00" });
    assert.deepEqual(t("4 pm"), { kind: "time", time: "16:00" });
    assert.deepEqual(t("4:30 pm"), { kind: "time", time: "16:30" });
    assert.deepEqual(t("10 a.m."), { kind: "time", time: "10:00" });
    assert.deepEqual(t("12 pm"), { kind: "time", time: "12:00" });
    assert.deepEqual(t("12 am"), { kind: "time", time: "00:00" });
    assert.deepEqual(t("noon"), { kind: "time", time: "12:00" });
  });
  it("part-of-day words settle it", () => {
    assert.deepEqual(t("shaam 4 baje"), { kind: "time", time: "16:00" });
    assert.deepEqual(t("subah 10 baje"), { kind: "time", time: "10:00" });
    assert.deepEqual(t("dopahar 12 baje"), { kind: "time", time: "12:00" });
    assert.deepEqual(parse("शाम 4 बजे").time, { kind: "time", time: "16:00" });
    assert.deepEqual(t("4 in the evening"), null, "a bare number with no 'at' or 'baje' is not a time");
    assert.deepEqual(t("at 4 in the evening"), { kind: "time", time: "16:00" });
  });
  it("a bare hour 1–12 is ambiguous, morning first", () => {
    assert.deepEqual(t("4 baje"), { kind: "ambiguous", options: ["04:00", "16:00"] });
    assert.deepEqual(parse("4 बजे").time, { kind: "ambiguous", options: ["04:00", "16:00"] });
    assert.deepEqual(t("at 11"), { kind: "ambiguous", options: ["11:00", "23:00"] });
    assert.deepEqual(t("4:30"), { kind: "ambiguous", options: ["04:30", "16:30"] });
    assert.deepEqual(t("saadhe 4"), { kind: "ambiguous", options: ["04:30", "16:30"] });
    assert.deepEqual(t("12 baje"), { kind: "ambiguous", options: ["00:00", "12:00"] });
  });
  it("24-hour and zero-padded times are definite", () => {
    assert.deepEqual(t("16:00"), { kind: "time", time: "16:00" });
    assert.deepEqual(t("09:20"), { kind: "time", time: "09:20" });
    assert.deepEqual(t("at 15"), { kind: "time", time: "15:00" });
  });
  it("impossible times are invalid", () => {
    assert.deepEqual(t("25:00"), { kind: "invalid" });
    assert.deepEqual(t("4:75 pm"), { kind: "invalid" });
    assert.deepEqual(t("15 am"), { kind: "invalid" });
  });
  it("dates are not read as times", () => {
    assert.equal(t("5/12"), null);
    assert.equal(t("5 dec"), null);
  });
});

describe("names, doctor, specialty, reason", () => {
  it("picks name words and leaves the rest", () => {
    assert.deepEqual(parse("Book Riya Sharma with Dr Rao tomorrow at 4pm").nameTokens, ["riya", "sharma"]);
    assert.deepEqual(parse("Book Riya Sharma with Dr Rao tomorrow at 4pm").doctorTokens, ["rao"]);
    assert.deepEqual(parse("Riya ka appointment kal 4 baje cancel karo").nameTokens, ["riya"]);
    assert.deepEqual(parse("रिया शर्मा का अपॉइंटमेंट रद्द करो").nameTokens, ["रिया", "शर्मा"]);
    assert.deepEqual(parse("डॉक्टर राव कल खाली हैं?").doctorTokens, ["राव"]);
    assert.deepEqual(parse("डॉक्टर राव कल खाली हैं?").nameTokens, []);
  });
  it("does not read lexicon words as names", () => {
    assert.deepEqual(nameTokens(["cancel", "friday", "dec", "shaam", "baje", "tomorrow", "radd"]).names, []);
  });
  it("finds a specialty", () => {
    assert.equal(parse("any skin doctor free tomorrow?").specialty, "Dermatology");
    assert.equal(parse("bachchon ke doctor kab free hai").specialty, "Paediatrics");
    assert.equal(parse("बच्चों के डॉक्टर कब खाली हैं").specialty, "Paediatrics");
    assert.equal(parse("book riya").specialty, null);
  });
  it("splits off a reason, keeping its case, at most 200 characters", () => {
    assert.deepEqual(splitReason("Cancel Riya because She is Travelling"), { head: "Cancel Riya", reason: "She is Travelling" });
    assert.deepEqual(splitReason("Riya ka cancel karo kyunki bukhar hai"), { head: "Riya ka cancel karo", reason: "bukhar hai" });
    assert.equal(splitReason(`cancel riya because ${"x".repeat(300)}`).reason?.length, 200);
    assert.deepEqual(splitReason("cancel riya"), { head: "cancel riya", reason: null });
    const p = parse("cancel riya because she will move to friday");
    assert.equal(p.intent, "cancel", "words in the reason do not change the intent");
    assert.equal(p.date, null);
  });
  it("refuses empty and too-long messages", () => {
    assert.deepEqual(parseMessage("  ", TODAY), { ok: false, reason: "empty" });
    assert.deepEqual(parseMessage("x".repeat(501), TODAY), { ok: false, reason: "too_long" });
  });
});

describe("phonetic keys", () => {
  it("transliterates Devanagari", () => {
    assert.equal(transliterate("रिया"), "riyaa");
    assert.equal(transliterate("मरीज़"), "mriiz", "inherent vowels are left out");
  });
  const same: [string, string][] = [
    ["Riya", "रिया"],
    ["Riya", "Ria"],
    ["Sharma", "शर्मा"],
    ["Vikram", "विक्रम"],
    ["Singh", "सिंह"],
    ["Meera", "मीरा"],
    ["Meera", "Mira"],
    ["Iyer", "अय्यर"],
    ["Rahul", "राहुल"],
    ["Verma", "वर्मा"],
    ["Ananya", "अनन्या"],
    ["Das", "दास"],
  ];
  for (const [a, b] of same) it(`${a} ≈ ${b}`, () => assert.equal(phoneticKey(a), phoneticKey(b)));
  it("keeps different names apart", () => {
    assert.notEqual(phoneticKey("Riya"), phoneticKey("Rahul"));
    assert.notEqual(phoneticKey("Sharma"), phoneticKey("Verma"));
    assert.notEqual(phoneticKey("Ananya"), phoneticKey("Iyer"));
  });
});
