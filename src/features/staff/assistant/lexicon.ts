/* Word lists for the AgentDesk AI preview (plan 36d), in English, Hinglish (Latin script) and Hindi
(Devanagari). Plain data: deterministic and unit-tested. No sample names live here. Latin entries
match whole words or phrases; Devanagari entries match as substrings (to allow verb endings). */

export type Intent = "find_patient" | "check_availability" | "book" | "reschedule" | "cancel";

/** Checked in this order: the first match wins ("cancel the booking" is a cancellation). */
export const INTENT_ORDER: readonly Intent[] = ["cancel", "reschedule", "book", "check_availability", "find_patient"];

export const INTENT_WORDS: Record<Intent, { latin: readonly string[]; devanagari: readonly string[] }> = {
  cancel: {
    latin: ["cancel", "cancellation", "call off", "radd", "radd karo", "cancel karo", "cancel kar do", "mat rakho"],
    devanagari: ["रद्द", "कैंसिल", "कैंसल"],
  },
  reschedule: {
    latin: ["reschedule", "move", "shift", "postpone", "change the time", "change time", "rebook", "time badlo", "time badal", "badal do", "badlo", "aage karo", "aage kar do"],
    devanagari: ["शिफ्ट", "बदल", "आगे कर"],
  },
  book: {
    latin: ["book", "booking", "new appointment", "make an appointment", "fix an appointment", "appointment lagao", "appointment laga do", "appointment fix", "book karo", "book kar do"],
    devanagari: ["बुक", "अपॉइंटमेंट लगा", "अपॉइंटमेंट बना", "अपॉइंटमेंट फिक्स"],
  },
  check_availability: {
    latin: ["free", "available", "availability", "slot", "slots", "open times", "free time", "khali", "khaali", "kab free", "time hai", "free hai", "kab milega", "kab milenge"],
    devanagari: ["खाली", "उपलब्ध", "फ्री", "कब मिल", "समय है"],
  },
  find_patient: {
    latin: ["find", "search", "look up", "lookup", "details", "who is", "show patient", "patient details", "dhundo", "dhoondo", "dhundho", "khojo", "batao", "details do"],
    devanagari: ["खोज", "ढूंढ", "ढूँढ", "जानकारी", "बताओ", "मरीज़", "मरीज"],
  },
};

/** Words that ask the assistant to decide a request. It never does: those stay in the Approval Center. */
export const DECISION_WORDS = { latin: ["approve", "reject", "decline", "manzoor", "mana karo"], devanagari: ["मंज़ूर", "मंजूर", "अस्वीकार"] };

/** Hinglish markers (Latin script). One is enough to treat a message as Hinglish. */
export const HINGLISH_MARKERS: ReadonlySet<string> = new Set([
  "karo", "kar", "karna", "kijiye", "hai", "hain", "kal", "aaj", "parso", "baje", "ka", "ki", "ke", "ko", "mein", "wala",
  "wali", "dhundo", "dhoondo", "dhundho", "khojo", "khali", "khaali", "batao", "badlo", "badal", "radd", "lagao", "subah",
  "shaam", "sham", "dopahar", "raat", "kya", "kab", "agle", "naya", "nayi", "chahiye", "mujhe", "unka", "unki", "saadhe",
  "sadhe", "aage", "milega", "milenge", "rakho", "mat", "bhi", "aur", "liye",
]);

/** English function words. With no Hinglish marker, one of these makes a message confidently English. */
export const ENGLISH_MARKERS: ReadonlySet<string> = new Set([
  "the", "with", "for", "please", "at", "on", "is", "are", "can", "could", "tomorrow", "today", "appointment", "visit",
  "patient", "doctor", "find", "book", "cancel", "move", "when", "what", "who", "show", "free", "available", "time", "to",
  "a", "an", "my", "his", "her", "of", "in",
]);

/** Words that are never names. Used to pick out name candidates. */
export const NOT_NAMES: ReadonlySet<string> = new Set([
  ...HINGLISH_MARKERS,
  ...ENGLISH_MARKERS,
  "dr", "doc", "doctor", "doctors", "appointment", "appointments", "visit", "visits", "slot", "slots", "patient", "patients",
  "am", "pm", "morning", "afternoon", "evening", "night", "noon", "and", "or", "from", "by", "it", "me", "i", "you", "need",
  "want", "next", "new", "this", "that", "sir", "madam", "ji", "do", "se", "par", "pe", "wale", "naam", "name", "change",
  "day", "date", "o'clock", "oclock", "because", "kyunki", "kyuki", "reason", "sample", "detail", "information", "info",
  "upcoming", "check", "times", "open", "get", "let", "know", "tell", "about", "any", "some", "one", "two",
  "hello", "hi", "hey", "there", "thanks", "thank", "namaste", "ok", "okay", "yes", "no", "haan", "nahi", "please",
]);

/** Specialty words → the specialization text in the sample data. Doctors are then found by that text. */
export const SPECIALTY_WORDS: Record<string, readonly string[]> = {
  "General Medicine": ["general", "physician", "gp", "medicine", "fever", "सामान्य", "फिजिशियन"],
  Dermatology: ["skin", "derma", "dermatologist", "dermatology", "twacha", "त्वचा", "चमड़ी", "स्किन"],
  Paediatrics: [
    "child", "children", "kids", "paediatric", "pediatric", "paediatrics", "pediatrics", "paediatrician", "pediatrician",
    "bachche", "bachcha", "bacchon", "bachchon", "bacchon", "बच्चों", "बच्चे", "बच्चा", "शिशु",
  ],
};

/** Words that introduce a doctor's name: "dr rao", "डॉक्टर राव". */
export const DOCTOR_PREFIX = { latin: ["dr", "doctor", "doc"], devanagari: ["डॉ", "डॉक्टर", "डाक्टर"] };

/* ---- Dates and times ---------------------------------------------------------------------------- */

export const TODAY_WORDS = { latin: ["today", "aaj"], devanagari: ["आज"] };
export const TOMORROW_WORDS = { latin: ["tomorrow"], devanagari: [] as string[] };
export const DAY_AFTER_WORDS = { latin: ["day after tomorrow"], devanagari: [] as string[] };
/** In Hindi, "kal" means both yesterday and tomorrow, and "parso" both day-before and day-after. Always asked. */
export const KAL_WORDS = { latin: ["kal"], devanagari: ["कल"] };
export const PARSO_WORDS = { latin: ["parso", "parson"], devanagari: ["परसों"] };

/** Weekday words, 0 = Sunday … 6 = Saturday. */
export const WEEKDAY_WORDS: readonly { latin: readonly string[]; devanagari: readonly string[] }[] = [
  { latin: ["sunday", "sun", "ravivar", "raviwar", "itvaar", "itwar"], devanagari: ["रविवार", "इतवार"] },
  { latin: ["monday", "mon", "somvar", "somwar"], devanagari: ["सोमवार"] },
  { latin: ["tuesday", "tue", "tues", "mangalvar", "mangalwar"], devanagari: ["मंगलवार"] },
  { latin: ["wednesday", "wed", "budhvar", "budhwar"], devanagari: ["बुधवार"] },
  { latin: ["thursday", "thu", "thurs", "guruvar", "guruwar", "brihaspativar"], devanagari: ["गुरुवार", "बृहस्पतिवार"] },
  { latin: ["friday", "fri", "shukravar", "shukrawar"], devanagari: ["शुक्रवार"] },
  { latin: ["saturday", "sat", "shanivar", "shaniwar"], devanagari: ["शनिवार"] },
];

export const MONTH_WORDS: readonly (readonly string[])[] = [
  ["jan", "january", "जनवरी"],
  ["feb", "february", "फरवरी"],
  ["mar", "march", "मार्च"],
  ["apr", "april", "अप्रैल"],
  ["may", "मई"],
  ["jun", "june", "जून"],
  ["jul", "july", "जुलाई"],
  ["aug", "august", "अगस्त"],
  ["sep", "sept", "september", "सितंबर", "सितम्बर"],
  ["oct", "october", "अक्टूबर"],
  ["nov", "november", "नवंबर", "नवम्बर"],
  ["dec", "december", "दिसंबर", "दिसम्बर"],
];

/** Part-of-day words that settle AM/PM. */
export const AM_WORDS = { latin: ["am", "a.m", "morning", "subah", "subha"], devanagari: ["सुबह"] };
export const PM_WORDS = {
  latin: ["pm", "p.m", "afternoon", "evening", "night", "dopahar", "dopehar", "shaam", "sham", "raat"],
  devanagari: ["दोपहर", "शाम", "रात"],
};
export const OCLOCK_WORDS = { latin: ["baje", "o'clock", "oclock"], devanagari: ["बजे"] };
/** "saadhe 4" = 4:30. */
export const HALF_PAST_WORDS = { latin: ["saadhe", "sadhe", "saade"], devanagari: ["साढ़े"] };

export const REASON_WORDS = ["because", "kyunki", "kyuki", "kyonki", "reason:", "क्योंकि", "वजह"];

/** Devanagari words that are never names (postpositions, helpers, clinic words). */
export const DEVANAGARI_STOP: ReadonlySet<string> = new Set([
  "का", "की", "के", "को", "से", "है", "हैं", "में", "पर", "करो", "कर", "करें", "करना", "करिए", "कीजिए", "दो", "दें",
  "दीजिए", "लिए", "और", "क्या", "कब", "वाले", "वाली", "वाला", "मरीज़", "मरीज", "डॉक्टर", "डॉ", "डाक्टर", "अपॉइंटमेंट",
  "टाइम", "समय", "बजे", "भी", "नया", "नई", "अगले", "अगला", "मुझे", "उनका", "उनकी", "जी", "साहब", "मैडम", "कोई", "कृपया",
  "दिन", "तारीख", "विज़िट", "विजिट", "स्लॉट", "हो", "था", "थी", "चाहिए", "साथ", "किसी", "उसका", "उसकी", "इस", "उस",
].map((w) => w.normalize("NFC")));
