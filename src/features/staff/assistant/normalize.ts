/* Text clean-up, word matching and language detection for the AgentDesk AI preview (plan 36d).
Pure and deterministic. Typed commands are never logged or stored: these functions only return
values to the in-memory conversation. */
import { ENGLISH_MARKERS, HINGLISH_MARKERS } from "./lexicon.ts";

export type Language = "en" | "hi" | "hinglish";

/** Longest message the assistant reads. Longer input is refused, not cut. */
export const MESSAGE_MAX = 500;

export type Normalized =
  | { ok: true; text: string; raw: string; tokens: string[]; plain: string }
  | { ok: false; reason: "empty" | "too_long" };

const DEVANAGARI = /[\u0900-\u097F]/;
const DEVANAGARI_DIGIT = /[\u0966-\u096F]/g;

/** Nukta letters (ज़, ढ़) decompose under NFC, so word lists are compared in NFC too. */
export function nfc(word: string): string {
  return word.normalize("NFC");
}

export function hasDevanagari(text: string): boolean {
  return DEVANAGARI.test(text);
}

/** Devanagari digits (०-९) become ASCII digits. */
export function asciiDigits(text: string): string {
  return text.replace(DEVANAGARI_DIGIT, (d) => String(d.charCodeAt(0) - 0x0966));
}

/** Words: split on spaces and punctuation; ":" "/" "-" "'" stay inside a word (4:30, 5/12, Riya's). */
export function tokenize(text: string): string[] {
  return text
    .split(/[\s,;!?()"“”‘’|।]+/u)
    .map((t) => t.replace(/^[.'-]+|[.\-]+$/g, ""))
    .map((t) => t.replace(/'s$/, ""))
    .filter((t) => t.length > 0);
}

/**
 * NFC, trimmed, spaces collapsed, Devanagari digits made ASCII. `text` is lower case; `raw` keeps
 * the original case (used only for a reason the staff member wrote).
 */
export function normalize(input: string): Normalized {
  const raw = asciiDigits(input.normalize("NFC")).replace(/\s+/g, " ").trim();
  if (raw.length === 0) return { ok: false, reason: "empty" };
  if (raw.length > MESSAGE_MAX) return { ok: false, reason: "too_long" };
  const text = raw.toLowerCase();
  const tokens = tokenize(text);
  if (tokens.length === 0) return { ok: false, reason: "empty" };
  return { ok: true, text, raw, tokens, plain: tokens.join(" ") };
}

/**
 * Does `plain` (tokens joined by single spaces) contain one of the words?
 * Latin words and phrases match whole words. Devanagari words match whole words, or anywhere
 * inside a word when `devanagariInside` is set (verb endings: बदलना, बदल दो).
 */
export function hasAny(
  plain: string,
  words: { latin?: readonly string[]; devanagari?: readonly string[] },
  devanagariInside = false,
): boolean {
  const padded = ` ${plain} `;
  if (words.latin?.some((w) => padded.includes(` ${w} `))) return true;
  return (words.devanagari ?? []).some((word) => {
    const w = nfc(word);
    return devanagariInside ? plain.includes(w) : padded.includes(` ${w} `);
  });
}

/**
 * The message's language when it can be told with confidence: any Devanagari → Hindi; a Hinglish
 * marker word → Hinglish; an English function word → English. Otherwise null (the caller keeps
 * the language of the conversation so far).
 */
export function detectLanguage(text: string): Language | null {
  if (hasDevanagari(text)) return "hi";
  const tokens = tokenize(text.toLowerCase());
  if (tokens.some((t) => HINGLISH_MARKERS.has(t))) return "hinglish";
  if (tokens.some((t) => ENGLISH_MARKERS.has(t))) return "en";
  return null;
}
