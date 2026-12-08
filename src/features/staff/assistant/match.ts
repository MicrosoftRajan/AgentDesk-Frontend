/* Finds the patients and doctors a staff message names, in the staff sample store only (plan 36d).
Nothing is invented: a result is always a record that already exists in the store.
- A direct match is a whole name word, or the start of one (3+ letters): "riya", "sharm".
- A sound-alike match uses the phonetic key ("रिया" ≈ "Riya"). It is never treated as certain:
  `sure` is false and the assistant asks "Did you mean …?". */
import type { SampleDoctor, SamplePatient, StaffDemoState } from "../demo/types.ts";
import { hasDevanagari } from "./normalize.ts";
import { phoneticKey } from "./phonetic.ts";

export type Match<T> =
  | { kind: "none" }
  | { kind: "one"; item: T; sure: boolean }
  | { kind: "many"; items: T[]; sure: boolean };

/** "Riya Sharma (Sample)" → ["riya", "sharma"]; "Dr Kavya Rao (Sample)" → ["kavya", "rao"]. */
export function nameWords(fullName: string): string[] {
  return fullName
    .replace(/\(sample\)/gi, "")
    .replace(/^\s*dr\.?\s+/i, "")
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/** The name as staff would type it, without "(Sample)" or "Dr". */
export function plainName(fullName: string): string {
  return nameWords(fullName)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

type TokenHit = "direct" | "phonetic" | null;

function tokenHit(token: string, words: readonly string[]): TokenHit {
  if (!hasDevanagari(token) && words.some((w) => w === token || (token.length >= 3 && w.startsWith(token)))) return "direct";
  const key = phoneticKey(token);
  if (key.length > 0 && token.length >= 2 && words.some((w) => phoneticKey(w) === key)) return "phonetic";
  return null;
}

type Scored<T> = { item: T; hits: number; sure: boolean; used: string[] };

function score<T>(items: readonly T[], tokens: readonly string[], wordsOf: (item: T) => string[]): Scored<T>[] {
  return items
    .map((item) => {
      const words = wordsOf(item);
      let hits = 0;
      let sure = true;
      const used: string[] = [];
      for (const token of tokens) {
        const hit = tokenHit(token, words);
        if (!hit) continue;
        hits += 1;
        used.push(token);
        if (hit === "phonetic") sure = false;
      }
      return { item, hits, sure, used };
    })
    .filter((s) => s.hits > 0);
}

function best<T>(scored: Scored<T>[]): { match: Match<T>; used: string[] } {
  if (scored.length === 0) return { match: { kind: "none" }, used: [] };
  const top = Math.max(...scored.map((s) => s.hits));
  let winners = scored.filter((s) => s.hits === top);
  // Prefer direct matches over sound-alikes when both reach the same count.
  if (winners.some((w) => w.sure)) winners = winners.filter((w) => w.sure);
  const used = [...new Set(winners.flatMap((w) => w.used))];
  const sure = winners.every((w) => w.sure);
  if (winners.length === 1) return { match: { kind: "one", item: winners[0]!.item, sure }, used };
  return { match: { kind: "many", items: winners.map((w) => w.item), sure }, used };
}

export function matchPatients(state: StaffDemoState, tokens: readonly string[]): { match: Match<SamplePatient>; used: string[] } {
  return best(score(state.patients, tokens, (p) => nameWords(p.fullName)));
}

/**
 * Doctors by name words and/or a specialty. Name words win; a specialty alone lists that
 * specialty's doctors (sure, since the words are the store's own specialization).
 */
export function matchDoctors(
  state: StaffDemoState,
  tokens: readonly string[],
  specialty: string | null,
): { match: Match<SampleDoctor>; used: string[] } {
  const pool = specialty ? state.doctors.filter((d) => d.specialization === specialty) : state.doctors;
  const byName = best(score(pool.length > 0 ? pool : state.doctors, tokens, (d) => nameWords(d.fullName)));
  if (byName.match.kind !== "none" || !specialty) return byName;
  if (pool.length === 0) return { match: { kind: "none" }, used: [] };
  if (pool.length === 1) return { match: { kind: "one", item: pool[0]!, sure: true }, used: [] };
  return { match: { kind: "many", items: [...pool], sure: true }, used: [] };
}

/**
 * Splits a message's name words between a patient and a doctor. Words after "Dr" go to doctors
 * only. Other words go to the patient match first; the words it did not use may name a doctor.
 */
export function matchNames(
  state: StaffDemoState,
  input: { nameTokens: readonly string[]; doctorTokens: readonly string[]; specialty: string | null },
): { patient: Match<SamplePatient>; doctor: Match<SampleDoctor>; unknown: string[] } {
  const patient = matchPatients(state, input.nameTokens);
  const leftover = input.nameTokens.filter((t) => !patient.used.includes(t));
  const doctorTokens = input.doctorTokens.length > 0 ? input.doctorTokens : leftover;
  const doctor = matchDoctors(state, doctorTokens, input.specialty);
  const claimed = new Set([...patient.used, ...doctor.used]);
  return {
    patient: patient.match,
    doctor: doctor.match,
    unknown: [...input.nameTokens, ...input.doctorTokens].filter((t) => !claimed.has(t)),
  };
}
