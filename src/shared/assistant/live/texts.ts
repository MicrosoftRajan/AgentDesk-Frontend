/* Fixed text of the live AgentDesk AI (plan 70e; patient lines added by plan 70g). Everything about
records comes from the server's replies; these lines only describe what the app itself did (discarded
a draft, couldn't reach the server). None of them says a change has happened: for staff only an
admin's approval changes a record, and for a patient only the server's answer.committed reply (after
their own Confirm) says so. */
import type { Language } from "../view-model.ts";

type Tr = Record<Language, string>;
const tr = (en: string, hinglish: string, hi: string): Tr => ({ en, hinglish, hi });

export const LIVE_TEXT = {
  intro: tr(
    "I can find a patient, check free times, and prepare booking, reschedule or cancellation requests. An admin approves every change.",
    "Main patient dhundh sakta hoon, free time check kar sakta hoon, aur booking, reschedule ya cancellation ki request bana sakta hoon. Har badlav admin approve karta hai.",
    "मैं मरीज़ ढूँढ सकता हूँ, ख़ाली समय देख सकता हूँ, और बुकिंग, समय बदलने या रद्द करने का अनुरोध बना सकता हूँ। हर बदलाव एडमिन मंज़ूर करते हैं।",
  ),
  discarded: tr("Draft discarded. Nothing was sent.", "Draft hata diya. Kuch nahi bheja gaya.", "ड्राफ़्ट हटा दिया। कुछ नहीं भेजा गया।"),
  edit: tr(
    "Tell me what to change, for example another date or time.",
    "Bataiye kya badalna hai, jaise doosri date ya time.",
    "बताइए क्या बदलना है, जैसे दूसरी तारीख़ या समय।",
  ),
  submittedAdmin: tr(
    "Sent for approval. Another admin must approve it before anything changes.",
    "Approval ke liye bhej diya. Kuch badalne se pehle doosre admin ko approve karna hoga.",
    "मंज़ूरी के लिए भेज दिया। कुछ बदलने से पहले दूसरे एडमिन को मंज़ूरी देनी होगी।",
  ),
  submittedReceptionist: tr(
    "Sent for approval. Nothing changes until an admin approves it.",
    "Approval ke liye bhej diya. Admin ke approve karne tak kuch nahi badlega.",
    "मंज़ूरी के लिए भेज दिया। एडमिन की मंज़ूरी तक कुछ नहीं बदलेगा।",
  ),
  unavailable: tr(
    "The assistant isn't available right now. Please try again in a little while.",
    "Assistant abhi available nahi hai. Thodi der baad try kijiye.",
    "सहायक अभी उपलब्ध नहीं है। थोड़ी देर बाद कोशिश करें।",
  ),
  rateLimited: tr(
    "Too many messages in a short time. Please wait a minute and try again.",
    "Kam samay mein bahut zyada messages. Ek minute ruk kar phir try kijiye.",
    "कम समय में बहुत ज़्यादा संदेश। एक मिनट रुककर फिर कोशिश करें।",
  ),
  draftInvalid: tr(
    "This draft can't be sent any more. Ask again.",
    "Yeh draft ab nahi bheja ja sakta. Dobara poochhiye.",
    "यह ड्राफ़्ट अब नहीं भेजा जा सकता। फिर से पूछें।",
  ),
  slotTaken: tr(
    "That time is no longer free. Nothing was sent. Ask again for another time.",
    "Yeh time ab free nahi hai. Kuch nahi bheja gaya. Doosre time ke liye dobara poochhiye.",
    "यह समय अब ख़ाली नहीं है। कुछ नहीं भेजा गया। दूसरे समय के लिए फिर से पूछें।",
  ),
  notChangeable: tr(
    "That visit can't be changed any more. Nothing was sent.",
    "Yeh visit ab badli nahi ja sakti. Kuch nahi bheja gaya.",
    "यह विज़िट अब बदली नहीं जा सकती। कुछ नहीं भेजा गया।",
  ),
  stale: tr(
    "The conversation changed in another window. Please send that again.",
    "Conversation doosri window mein badal gayi. Kripya dobara bhejiye.",
    "बातचीत किसी दूसरी विंडो में बदल गई। कृपया फिर से भेजें।",
  ),
  network: tr(
    "Could not reach the server. Please try again.",
    "Server tak nahi pahunch paaye. Phir try kijiye.",
    "सर्वर तक नहीं पहुँच सके। फिर से कोशिश करें।",
  ),
  failed: tr("Something went wrong. Please try again.", "Kuch gadbad ho gayi. Phir try kijiye.", "कुछ गड़बड़ हो गई। फिर से कोशिश करें।"),
  /* Plan 70g: the patient assistant. */
  patientIntro: tr(
    "I can find doctors, check free times, and prepare a booking, a move or a cancellation of your own visits. Nothing changes until you tap Confirm.",
    "Main doctors dhundh sakta hoon, free time check kar sakta hoon, aur aapki visits ki booking, time badalne ya cancel ka draft bana sakta hoon. Confirm dabane tak kuch nahi badlega.",
    "मैं डॉक्टर ढूँढ सकता हूँ, ख़ाली समय देख सकता हूँ, और आपकी विज़िट की बुकिंग, समय बदलने या रद्द करने का ड्राफ़्ट बना सकता हूँ। Confirm दबाने तक कुछ नहीं बदलेगा।",
  ),
  /* After the patient's own Confirm, when the server couldn't match the saved visit to the draft
  (or couldn't be reached). The appointment API's own toast already said what it did. */
  checkAppointments: tr(
    "Please check Appointments for the latest details of this visit.",
    "Is visit ki taaza jaankari ke liye Appointments dekhiye.",
    "इस विज़िट की ताज़ा जानकारी के लिए Appointments देखें।",
  ),
} satisfies Record<string, Tr>;

export type LiveTextKey = keyof typeof LIVE_TEXT;

export const liveText = (lang: Language, key: LiveTextKey) => LIVE_TEXT[key][lang];

/** The info line under the patient assistant's header (plan 70g; where the words go: plan 98). */
export const PATIENT_NOTICE = {
  badge: null,
  banner: "The assistant only prepares a change. Nothing changes until you tap Confirm and the clinic's booking system saves it. Your messages are read by an outside AI service, so please leave out health details.",
} as const;

/** The info line under the header. Not translated, like the rest of the staff app's chrome. */
export const LIVE_NOTICE = {
  badge: null,
  banner: "Booking, reschedule and cancellation become requests that an admin must approve. Nothing changes until then.",
} as const;
