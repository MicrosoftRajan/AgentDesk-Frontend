/* Rough sound-alike keys for names, so "रिया" finds "Riya" and "Meera" finds "Mira" (plan 36d).
A key is the name's consonant skeleton: Devanagari is transliterated, aspirates and common
spelling variants are merged, vowels (and h, y) are dropped, doubled letters collapse, and a
leading vowel becomes "V". A match on the key alone is never treated as certain: the assistant
shows it as a "Did you mean…" choice. */
import { nfc } from "./normalize.ts";

const CONSONANTS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d",
  ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r",
  ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h",
};
const VOWELS: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "ii", उ: "u", ऊ: "uu", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऋ: "ri",
  "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri", "ॉ": "o", "ॅ": "e",
  "ं": "n", "ँ": "n", "ः": "h",
};
/** Nukta forms after NFC (consonant + ़): ज़ → z, फ़ → f, ड़ → r, ढ़ → rh, क़ → q, ख़ → kh, ग़ → g. */
const NUKTA: Record<string, string> = { ज: "z", फ: "f", ड: "r", ढ: "rh", क: "q", ख: "kh", ग: "g" };

/** Devanagari → plain Latin letters. Inherent vowels are left out; the key drops vowels anyway. */
export function transliterate(word: string): string {
  const chars = [...nfc(word)];
  let out = "";
  for (let i = 0; i < chars.length; i += 1) {
    const c = chars[i]!;
    if (chars[i + 1] === "़" && NUKTA[c]) {
      out += NUKTA[c];
      i += 1;
    } else if (CONSONANTS[c]) out += CONSONANTS[c];
    else if (VOWELS[c]) out += VOWELS[c];
    else if (c === "्" || c === "़") continue; // virama, stray nukta
    else out += c;
  }
  return out;
}

export function phoneticKey(word: string): string {
  const latin = transliterate(word.toLowerCase()).replace(/[^a-z]/g, "");
  if (latin.length === 0) return "";
  const lead = /^[aeiou]/.test(latin) ? "V" : "";
  const skeleton = latin
    .replace(/ao$/, "av") // Rao ≈ राव (raav)
    .replace(/ph/g, "f")
    .replace(/sh/g, "s")
    .replace(/([kgcjtdpb])h/g, "$1")
    .replace(/ck/g, "k")
    .replace(/x/g, "ks")
    .replace(/q/g, "k")
    .replace(/c/g, "k")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/[aeiouhy]/g, "")
    .replace(/(.)\1+/g, "$1")
    .replace(/ng/g, "n");
  return lead + skeleton;
}
