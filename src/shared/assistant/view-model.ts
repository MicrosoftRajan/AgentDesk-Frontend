/* What an AgentDesk AI panel shows (plan 70e §1; moved here by plan 70g so the patient assistant can
share it). Neutral: no sample store, no engine, no server, no role. The staff demo engine (plan 36d),
the staff live session (plan 70e) and the patient live session (plan 70g) all produce these shapes.
Types only, apart from two small constants. */
import type { IconName } from "../icons/paths.ts";

/** The three languages the assistant answers in (the server's templates and the demo engine). */
export type Language = "en" | "hi" | "hinglish";

export type ViewKind = "cancel" | "reschedule" | "book";

/** The longest message the composer accepts. Equals the demo's MESSAGE_MAX and the server's limit. */
export const PANEL_MESSAGE_MAX = 500;

/** The longest reason on a draft. Equals the demo's REASON_MAX and the server's limit. */
export const PANEL_REASON_MAX = 200;

/**
 * What a tapped button means. The demo engine resolves its own picks against the sample store;
 * a live choice carries the server's short handle (P1, D1, A1, S1) and nothing else.
 */
export type Pick =
  | { field: "patient"; id: string }
  | { field: "doctor"; id: string }
  | { field: "visit"; id: string }
  | { field: "date"; date: string }
  | { field: "otherDate" }
  | { field: "time"; time: string }
  | { field: "slot"; doctorId: string; date: string; time: string }
  | { field: "handle"; handle: string };

export type Choice = { label: string; pick: Pick };

export type PatientCard = {
  patientId: string;
  name: string;
  dateOfBirth: string;
  visits: { visitId: string; label: string }[];
};

export type ViewSlot = { startTime: string; endTime: string };

/** The parts of a draft the panel shows. The demo's Preview adds the request input it submits. */
export type PreviewView = {
  kind: ViewKind;
  patientName: string;
  doctorName: string;
  /** Reschedule and cancel: the visit as it is now. */
  current: { date: string; startTime: string } | null;
  /** Booking and reschedule: the time asked for. */
  requested: { date: string; startTime: string } | null;
  reason: string | null;
};

export type Body<P extends PreviewView = PreviewView> =
  | { type: "text"; text: string }
  | { type: "choices"; text: string; choices: Choice[] }
  | { type: "patients"; text: string; patients: PatientCard[] }
  | { type: "slots"; text: string; doctorId: string; date: string; slots: ViewSlot[] }
  | { type: "preview"; text: string; preview: P }
  | { type: "submitted"; text: string; requestId: string; kind: ViewKind }
  | { type: "error"; text: string };

export type Message<P extends PreviewView = PreviewView> = { id: string; from: "staff" | "assistant"; body: Body<P> };

/** What the panel needs of a conversation. The demo engine's Conversation has more fields. */
export type PanelConversation = {
  language: Language;
  messages: Message[];
  /** The one assistant message whose buttons still work (choices, slots or a preview). */
  activeId: string | null;
};

export type AssistantEvent =
  | { type: "text"; text: string }
  | { type: "pick"; messageId: string; pick: Pick; label: string }
  | { type: "submit"; messageId: string; reason?: string }
  | { type: "edit"; messageId: string }
  | { type: "discard"; messageId: string }
  | { type: "clear" };

/** Plan 71: a "Try asking" card. Tapping it sends `prompt` like typed text. */
export type Starter = { icon: IconName; title: string; prompt: string };

/** Everything the panel shows besides fixed layout, from the demo mount or the live mount. */
export type AssistantSession = {
  conversation: PanelConversation;
  dispatch: (event: AssistantEvent) => void;
  /** The first assistant bubble while the conversation is empty. */
  intro: string;
  /** Tappable first messages. Empty when there is nothing real to suggest. */
  suggestions: string[];
  /** Plan 71: cards with an icon and a title. When absent, `suggestions` show as cards instead. */
  starters?: readonly Starter[];
  /** The header badge (null for none) and the info line under the header. */
  notice: { badge: string | null; banner: string };
  /** A reply is on its way: the composer waits and a "thinking" bubble shows. */
  busy: boolean;
  /** Whether a draft's time is still free. null when there is no check to show. */
  previewFree: (preview: PreviewView) => boolean | null;
};
