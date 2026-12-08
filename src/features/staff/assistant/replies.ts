/* Fixed reply templates for the AgentDesk AI preview (plan 36d) in English, Hindi and Hinglish.
Rules every template follows:
- A request is never described as done: no "booked", "cancelled", "rescheduled", "ho gaya".
  Changes happen only when an admin approves, and the replies say so.
- Names, dates, times and doctors come in as parameters from the sample store. Nothing is made up. */
import type { RuleCode } from "../demo/rules.ts";
import type { RequestKind, StaffRole } from "../demo/types.ts";
import type { Language } from "./normalize.ts";

const EN_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HI_WEEKDAYS = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
const HI_MONTHS = ["जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Always carries the full date, so "Kal" in a reply is never ambiguous. */
export function dayLabel(lang: Language, date: string, today: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const year = date.slice(0, 4) === today.slice(0, 4) ? "" : ` ${date.slice(0, 4)}`;
  const base =
    lang === "hi"
      ? `${HI_WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${HI_MONTHS[d.getUTCMonth()]}${year}`
      : `${EN_WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${EN_MONTHS[d.getUTCMonth()]}${year}`;
  const rel =
    date === today
      ? { en: "Today", hinglish: "Aaj", hi: "आज" }
      : date === addDays(today, 1)
        ? { en: "Tomorrow", hinglish: "Kal", hi: "कल" }
        : date === addDays(today, -1)
          ? { en: "Yesterday", hinglish: "Kal (beeta hua)", hi: "बीता हुआ कल" }
          : null;
  return rel ? `${rel[lang]}, ${base}` : base;
}

/** "4:00 PM" in every language: the clinic's screens use the same format. */
export function timeLabel(time: string): string {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

type Tr = Record<Language, string>;
const tr = (en: string, hinglish: string, hi: string): Tr => ({ en, hinglish, hi });

const KIND: Record<RequestKind, Tr> = {
  book: tr("booking", "booking", "बुकिंग"),
  reschedule: tr("reschedule", "reschedule", "समय बदलने"),
  cancel: tr("cancellation", "cancellation", "रद्द करने"),
};

const REFUSAL: Record<RuleCode, Tr> = {
  FORBIDDEN: tr("Your role can't do that.", "Aapke role se yeh nahi ho sakta.", "आपकी भूमिका से यह नहीं हो सकता।"),
  NOT_FOUND: tr(
    "I couldn't find that sample record any more.",
    "Woh sample record ab nahi mila.",
    "वह सैंपल रिकॉर्ड अब नहीं मिला।",
  ),
  NOT_PENDING: tr("That request has already been decided.", "Us request par faisla ho chuka hai.", "उस अनुरोध पर फ़ैसला हो चुका है।"),
  EXPIRED: tr("That request expired.", "Woh request expire ho gayi.", "वह अनुरोध समाप्त हो गया।"),
  VISIT_NOT_CHANGEABLE: tr(
    "That visit can't be changed any more: only a scheduled visit that hasn't started can.",
    "Yeh visit ab badli nahi ja sakti: sirf scheduled visit jo shuru nahi hui, wahi badal sakti hai.",
    "यह विज़िट अब नहीं बदली जा सकती: सिर्फ़ वही निर्धारित विज़िट बदल सकती है जो शुरू नहीं हुई।",
  ),
  DUPLICATE_REQUEST: tr(
    "There's already a request waiting for approval for this.",
    "Iske liye ek request pehle se approval ke liye ruki hai.",
    "इसके लिए एक अनुरोध पहले से मंज़ूरी के लिए रुका है।",
  ),
  SAME_TIME: tr("That's the visit's current time. Pick a different one.", "Yeh to abhi wala time hai. Koi aur time chuniye.", "यह तो अभी का समय है। कोई दूसरा समय चुनें।"),
  OUTSIDE_WINDOW: tr(
    "Pick a day from today up to 90 days ahead.",
    "Aaj se 90 din ke andar ka din chuniye.",
    "आज से 90 दिन के अंदर का दिन चुनें।",
  ),
  SLOT_NOT_AVAILABLE: tr("That time isn't free.", "Yeh time free nahi hai.", "यह समय ख़ाली नहीं है।"),
  INVALID_INPUT: tr("Pick a valid day and time.", "Sahi din aur time chuniye.", "सही दिन और समय चुनें।"),
  SELF_DECISION: tr(
    "You sent this request, so another admin must decide it.",
    "Yeh request aapne bheji hai, isliye koi doosra admin faisla karega.",
    "यह अनुरोध आपने भेजा है, इसलिए कोई दूसरा एडमिन फ़ैसला करेगा।",
  ),
};

export function refusalText(lang: Language, code: RuleCode): string {
  return REFUSAL[code][lang];
}

/** Every reply, by key. Parameters are plain strings already formatted for the language. */
export const R = {
  help: tr(
    "I can find a patient, check free times, and prepare booking, reschedule or cancellation requests. An admin approves every change. Try one of the suggestions below.",
    "Main patient dhundh sakta hoon, free time check kar sakta hoon, aur booking, reschedule ya cancellation ki request bana sakta hoon. Har badlav admin approve karta hai. Neeche diye sujhaav try kijiye.",
    "मैं मरीज़ ढूँढ सकता हूँ, ख़ाली समय देख सकता हूँ, और बुकिंग, समय बदलने या रद्द करने का अनुरोध बना सकता हूँ। हर बदलाव एडमिन मंज़ूर करते हैं। नीचे दिए सुझाव आज़माएँ।",
  ),
  notUnderstood: tr(
    "Sorry, I didn't understand that. I can find a patient, check free times, or prepare a booking, reschedule or cancellation request.",
    "Maaf kijiye, samajh nahi aaya. Main patient dhundh sakta hoon, free time dekh sakta hoon, ya booking, reschedule ya cancellation request bana sakta hoon.",
    "माफ़ कीजिए, समझ नहीं आया। मैं मरीज़ ढूँढ सकता हूँ, ख़ाली समय देख सकता हूँ, या बुकिंग, समय बदलने या रद्द करने का अनुरोध बना सकता हूँ।",
  ),
  tooLong: tr(
    "That message is too long. Please keep it under 500 characters.",
    "Message bahut lamba hai. 500 characters se chhota rakhiye.",
    "संदेश बहुत लंबा है। इसे 500 अक्षरों से छोटा रखें।",
  ),
  decisionAdmin: tr(
    "I can't approve or reject requests. Open Approvals to decide them.",
    "Main request approve ya reject nahi kar sakta. Faisla Approvals mein kijiye.",
    "मैं अनुरोध मंज़ूर या अस्वीकार नहीं कर सकता। फ़ैसला अप्रूवल्स में करें।",
  ),
  decisionReceptionist: tr(
    "I can't approve or reject requests. An admin decides them in Approvals.",
    "Main request approve ya reject nahi kar sakta. Admin Approvals mein faisla karte hain.",
    "मैं अनुरोध मंज़ूर या अस्वीकार नहीं कर सकता। एडमिन अप्रूवल्स में फ़ैसला करते हैं।",
  ),
  askPatient: tr("Which patient?", "Kaun sa patient?", "कौन सा मरीज़?"),
  patientNotFound: tr(
    "I couldn't find a sample patient called “{name}”. Which patient did you mean?",
    "“{name}” naam ka koi sample patient nahi mila. Aap kis patient ki baat kar rahe hain?",
    "“{name}” नाम का कोई सैंपल मरीज़ नहीं मिला। आप किस मरीज़ की बात कर रहे हैं?",
  ),
  pickPatient: tr("More than one patient matches. Which one?", "Ek se zyada patient mile. Kaun sa?", "एक से ज़्यादा मरीज़ मिले। कौन सा?"),
  didYouMeanPatient: tr("Did you mean this patient?", "Kya aapka matlab is patient se hai?", "क्या आपका मतलब इस मरीज़ से है?"),
  foundPatient: tr("Here's what I found for {name}.", "{name} ki jaankari:", "{name} की जानकारी:"),
  askDoctor: tr("Which doctor?", "Kaun se doctor?", "कौन से डॉक्टर?"),
  doctorNotFound: tr(
    "I couldn't find that doctor. Which doctor did you mean?",
    "Woh doctor nahi mile. Kaun se doctor?",
    "वे डॉक्टर नहीं मिले। कौन से डॉक्टर?",
  ),
  didYouMeanDoctor: tr("Did you mean this doctor?", "Kya aapka matlab in doctor se hai?", "क्या आपका मतलब इन डॉक्टर से है?"),
  askVisit: tr("Which visit?", "Kaun si visit?", "कौन सी विज़िट?"),
  noVisits: tr(
    "{name} has no upcoming scheduled visit that can be changed (a visit that already has a waiting request can't get another).",
    "{name} ki koi aane wali scheduled visit nahi hai jo badli ja sake (jis visit ki request pehle se ruki hai, uski nayi request nahi ban sakti).",
    "{name} की कोई आने वाली निर्धारित विज़िट नहीं है जो बदली जा सके (जिस विज़िट का अनुरोध पहले से रुका है, उसका नया अनुरोध नहीं बन सकता)।",
  ),
  askDate: tr("Which day?", "Kaun sa din?", "कौन सा दिन?"),
  confirmKal: tr(
    "“{word}” can mean two days. Which day do you mean?",
    "“{word}” ke do matlab ho sakte hain. Kaun sa din?",
    "“{word}” के दो मतलब हो सकते हैं। कौन सा दिन?",
  ),
  datePassed: tr("{day} has already passed. Pick another day.", "{day} nikal chuka hai. Koi aur din chuniye.", "{day} बीत चुका है। कोई और दिन चुनें।"),
  dateInvalid: tr("That isn't a real date. Which day?", "Yeh sahi date nahi hai. Kaun sa din?", "यह सही तारीख़ नहीं है। कौन सा दिन?"),
  askTime: tr("Which time?", "Kaun sa time?", "कौन सा समय?"),
  confirmMeridiem: tr("Morning or evening?", "Subah ya shaam?", "सुबह या शाम?"),
  timeInvalid: tr("That isn't a valid time. Which time?", "Yeh sahi time nahi hai. Kaun sa time?", "यह सही समय नहीं है। कौन सा समय?"),
  freeSlots: tr("Free times with {doctor} on {day}:", "{doctor} ke free time, {day}:", "{doctor} के ख़ाली समय, {day}:"),
  noSlots: tr(
    "{doctor} has no free times on {day}. Pick another day.",
    "{doctor} ke paas {day} ko koi free time nahi hai. Koi aur din chuniye.",
    "{doctor} के पास {day} को कोई ख़ाली समय नहीं है। कोई और दिन चुनें।",
  ),
  timeFree: tr("{time} on {day} is free with {doctor}.", "{doctor} ke saath {day} ko {time} free hai.", "{doctor} के साथ {day} को {time} ख़ाली है।"),
  timeTaken: tr(
    "{time} isn't free with {doctor} on {day}. Free times that day:",
    "{doctor} ke saath {day} ko {time} free nahi hai. Us din ke free time:",
    "{doctor} के साथ {day} को {time} ख़ाली नहीं है। उस दिन के ख़ाली समय:",
  ),
  pickSlotToBook: tr("Pick a time to prepare a booking request.", "Booking request ke liye time chuniye.", "बुकिंग अनुरोध के लिए समय चुनें।"),
  preview: tr(
    "Here's the {kind} request. Nothing changes until an admin approves it.",
    "Yeh {kind} request hai. Admin ke approve karne tak kuch nahi badlega.",
    "यह {kind} का अनुरोध है। एडमिन की मंज़ूरी तक कुछ नहीं बदलेगा।",
  ),
  submittedReceptionist: tr(
    "Your {kind} request was sent for approval. Status: pending. The visit stays as it is until an admin approves it.",
    "Aapki {kind} request approval ke liye bhej di gayi hai. Status: pending. Admin ke approve karne tak visit waisi hi rahegi.",
    "आपका {kind} का अनुरोध मंज़ूरी के लिए भेज दिया गया है। स्थिति: लंबित। एडमिन की मंज़ूरी तक विज़िट वैसी ही रहेगी।",
  ),
  submittedAdmin: tr(
    "Your {kind} request was sent for approval. Status: pending. You sent it, so another admin must approve it; nothing changes until then.",
    "Aapki {kind} request approval ke liye bhej di gayi hai. Status: pending. Aapne bheji hai, isliye koi doosra admin approve karega; tab tak kuch nahi badlega.",
    "आपका {kind} का अनुरोध मंज़ूरी के लिए भेज दिया गया है। स्थिति: लंबित। आपने भेजा है, इसलिए कोई दूसरा एडमिन मंज़ूर करेगा; तब तक कुछ नहीं बदलेगा।",
  ),
  notSent: tr("The request wasn't sent. {why}", "Request nahi bheji gayi. {why}", "अनुरोध नहीं भेजा गया। {why}"),
  discarded: tr("Okay, I've discarded that draft. Nothing was sent.", "Theek hai, draft hata diya. Kuch nahi bheja gaya.", "ठीक है, ड्राफ़्ट हटा दिया। कुछ नहीं भेजा गया।"),
  nothingToSubmit: tr("There's no request ready to send.", "Bhejne ke liye koi request taiyaar nahi hai.", "भेजने के लिए कोई अनुरोध तैयार नहीं है।"),
  optionOther: tr("Another day", "Koi aur din", "कोई और दिन"),
  morning: tr("Morning", "Subah", "सुबह"),
  evening: tr("Afternoon / evening", "Dopahar / shaam", "दोपहर / शाम"),
} satisfies Record<string, Tr>;

export type ReplyKey = keyof typeof R;

export function reply(lang: Language, key: ReplyKey, params: Record<string, string> = {}): string {
  return R[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => params[k] ?? "");
}

export function kindLabel(lang: Language, kind: RequestKind): string {
  return KIND[kind][lang];
}

export function decisionReply(lang: Language, role: StaffRole): string {
  return reply(lang, role === "admin" ? "decisionAdmin" : "decisionReceptionist");
}
