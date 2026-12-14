/* Plan 70e §2 (shared since 70g): one live AgentDesk AI conversation, driven against the plan 70d server.
- State lives in memory only: the transcript, the server conversation id, its version and any draft.
  Nothing goes to device storage or logs. Disposing (sign-out, role change, leaving) drops it all.
- One request at a time. A second send or tap while one is in flight is ignored.
- Every message carries a fresh clientMessageId and the current version. A tapped choice sends only
  the server's handle.
- What a draft's main button does depends on who is asking:
  - staff ("card"): Send for approval sends the draft token once. Only an admin's approval changes a record.
  - patient ("confirm", plan 70g): it opens the appointment API's own confirm step (the screen shows
    the existing sheet or dialog). Only that step changes anything. Afterwards the server reads the
    saved visit, matches it to the draft and answers; if it can't, the app says only "check
    Appointments", because the appointment API's own message already said what it did.
Plain TypeScript with an injected API, so node tests can drive it without React or a server. */
import type { AssistantEvent, Language, Message, PanelConversation } from "../view-model.ts";
import { cleanReason, replyBody, type LivePreview } from "./adapter.ts";
import { liveText, type LiveTextKey } from "./texts.ts";
import { isApiFailure, type CardSubmit, type ConfirmSubmit, type ConversationApi, type MessageBody, type ServerDraft, type ServerReply } from "./types.ts";

export type LiveMessage = Message<LivePreview>;

/** Patient only: the draft whose Confirm step is open on screen. */
export type Confirming = { messageId: string; draft: ServerDraft };

export type LiveState = {
  conversation: Omit<PanelConversation, "messages"> & { messages: LiveMessage[] };
  busy: boolean;
  seq: number;
  confirming: Confirming | null;
};

export type AssistantSessionDeps = {
  api: ConversationApi;
  submit: CardSubmit | ConfirmSubmit;
  /** A uuid v4 for each message's clientMessageId. */
  newId: () => string;
  /** Pause before re-asking for a reply that is still being written. */
  wait?: (ms: number) => Promise<void>;
};

/** How often, and how long apart, to re-ask while the server is still answering the same message. */
export const IN_PROGRESS_RETRIES = 5;
export const IN_PROGRESS_WAIT_MS = 1500;

export const emptyLiveState = (language: Language = "en"): LiveState => ({
  conversation: { language, messages: [], activeId: null },
  busy: false,
  seq: 1,
  confirming: null,
});

/** Thrown inside a turn when the server says our version is out of date; carries its last reply. */
class Stale extends Error {
  readonly reply: ServerReply | null;
  constructor(reply: ServerReply | null) {
    super("stale");
    this.reply = reply;
  }
}

type Payload = { text: string } | { choice: { handle: string } };

export function createAssistantSession(deps: AssistantSessionDeps) {
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const tokenless = deps.submit.kind === "confirm";
  let state = emptyLiveState();
  let serverId: string | null = null;
  /** null: unknown (after a card was created or a change committed); re-read before the next send. */
  let version: number | null = null;
  let inFlight = false;
  /** Bumped by clear and dispose: answers to an older generation are dropped. */
  let generation = 0;
  /** Patient drafts by message id (memory only), for the confirm step. */
  let drafts = new Map<string, ServerDraft>();
  const listeners = new Set<() => void>();

  const set = (next: LiveState) => {
    state = next;
    for (const l of listeners) l();
  };

  const push = (s: LiveState, from: LiveMessage["from"], body: LiveMessage["body"], active = false): LiveState => {
    const id = `m${s.seq}`;
    return {
      ...s,
      seq: s.seq + 1,
      conversation: { ...s.conversation, messages: [...s.conversation.messages, { id, from, body }], activeId: active ? id : null },
    };
  };
  const say = (s: LiveState, key: LiveTextKey, type: "text" | "error" = "text") => push(s, "assistant", { type, text: liveText(s.conversation.language, key) });

  const applyReply = (s: LiveState, reply: ServerReply): LiveState => {
    const { body, active } = replyBody(reply, { tokenless });
    const next = push({ ...s, conversation: { ...s.conversation, language: reply.language } }, "assistant", body, active);
    if (tokenless && reply.draft) drafts.set(`m${s.seq}`, reply.draft);
    return next;
  };

  const errorKey = (error: unknown): LiveTextKey => {
    if (!isApiFailure(error)) return "failed";
    if (error.status === 0) return "network";
    if (error.status === 503) return "unavailable";
    if (error.status === 429) return "rateLimited";
    if (error.code === "DRAFT_INVALID") return "draftInvalid";
    if (error.code === "SLOT_NOT_AVAILABLE") return "slotTaken";
    if (error.code === "APPOINTMENT_NOT_CHANGEABLE") return "notChangeable";
    return "failed";
  };

  async function ensureConversation(): Promise<string> {
    if (!serverId) {
      const created = await deps.api.create();
      serverId = created.id;
      version = created.version;
    } else if (version === null) {
      version = (await deps.api.get(serverId)).version;
    }
    return serverId;
  }

  async function exchange(payload: Payload): Promise<ServerReply> {
    let recreated = false;
    let id = await ensureConversation();
    let body: MessageBody = { clientMessageId: deps.newId(), version: version!, ...payload };
    for (let attempt = 0; ; attempt += 1) {
      try {
        const answer = await deps.api.send(id, body);
        version = answer.version;
        return answer.reply;
      } catch (error) {
        if (!isApiFailure(error)) throw error;
        if (error.code === "MESSAGE_IN_PROGRESS" && attempt < IN_PROGRESS_RETRIES) {
          // The same clientMessageId again: once the first answer is saved, the server returns it.
          await wait(IN_PROGRESS_WAIT_MS);
          continue;
        }
        if (error.code === "CONVERSATION_NOT_FOUND" && !recreated) {
          // Ended by the 24-hour sweep or in another window: start a new one and send once more.
          recreated = true;
          serverId = null;
          id = await ensureConversation();
          body = { clientMessageId: deps.newId(), version: version!, ...payload };
          continue;
        }
        if (error.code === "CONVERSATION_STALE") {
          const fresh = await deps.api.get(id);
          version = fresh.version;
          throw new Stale(fresh.reply);
        }
        throw error;
      }
    }
  }

  async function turn(label: string, payload: Payload) {
    if (inFlight || state.confirming) return;
    inFlight = true;
    const gen = generation;
    set({ ...push(state, "staff", { type: "text", text: label }), busy: true });
    let next: (s: LiveState) => LiveState;
    try {
      const reply = await exchange(payload);
      next = (s) => applyReply(s, reply);
    } catch (error) {
      if (error instanceof Stale) next = (s) => (error.reply ? applyReply(s, error.reply) : say(s, "stale", "error"));
      else {
        const key = errorKey(error);
        next = (s) => say(s, key, "error");
      }
    } finally {
      // A clear or dispose meanwhile has already reset the guard for the new generation.
      if (gen === generation) inFlight = false;
    }
    if (gen === generation) set({ ...next(state), busy: false });
  }

  async function sendCard(submit: CardSubmit, messageId: string, reasonInput: string | undefined) {
    const message = state.conversation.messages.find((m) => m.id === messageId);
    if (inFlight || !message || message.body.type !== "preview") return;
    const preview = message.body.preview;
    if (!preview.draftToken) {
      set(say({ ...state, conversation: { ...state.conversation, activeId: null } }, "draftInvalid", "error"));
      return;
    }
    inFlight = true;
    const gen = generation;
    // The token is used once: the preview's buttons stop working at once.
    set({ ...state, busy: true, conversation: { ...state.conversation, activeId: null } });
    let next: (s: LiveState) => LiveState;
    try {
      const reason = cleanReason(preview.action, reasonInput);
      const card = await submit.createCard({ draftToken: preview.draftToken, ...(reason ? { reason } : {}) });
      // The server released the conversation (its version moved on): re-read it before the next send.
      version = null;
      next = (s) =>
        push(s, "assistant", {
          type: "submitted",
          text: liveText(s.conversation.language, submit.submittedKey),
          requestId: card.id,
          kind: card.action,
        });
    } catch (error) {
      const key = errorKey(error);
      next = (s) => say(s, key, "error");
    } finally {
      // A clear or dispose meanwhile has already reset the guard for the new generation.
      if (gen === generation) inFlight = false;
    }
    if (gen === generation) set({ ...next(state), busy: false });
  }

  /** Patient: open the confirm step for this draft. Its buttons stop working until the step closes. */
  function openConfirm(messageId: string) {
    const draft = drafts.get(messageId);
    if (inFlight || state.confirming || !draft) return;
    set({ ...state, confirming: { messageId, draft }, conversation: { ...state.conversation, activeId: null } });
  }

  /** Patient: the confirm step closed without saving anything. The draft can be confirmed again. */
  function confirmClosed() {
    const c = state.confirming;
    if (!c) return;
    set({ ...state, confirming: null, conversation: { ...state.conversation, activeId: c.messageId } });
  }

  /** Patient: the appointment API saved the change (its own message has already said so). Ask the
  server to match the saved visit to the draft; only its reply speaks about the record. */
  async function confirmDone(submit: ConfirmSubmit, appointmentId: string) {
    if (!state.confirming || inFlight) return;
    inFlight = true;
    const gen = generation;
    drafts = new Map();
    set({ ...state, confirming: null, busy: true, conversation: { ...state.conversation, activeId: null } });
    let next: (s: LiveState) => LiveState;
    try {
      if (!serverId || version === null) throw new Error("no conversation");
      const answer = await submit.committed(serverId, { version, appointmentId });
      version = answer.version;
      next = (s) => applyReply(s, answer.reply);
    } catch {
      // Not matched (409 COMMIT_MISMATCH), stale, or unreachable. The change itself is saved either
      // way, so nothing here says it failed. Re-read the version before the next send.
      version = null;
      next = (s) => say(s, "checkAppointments");
    } finally {
      if (gen === generation) inFlight = false;
    }
    if (gen === generation) set({ ...next(state), busy: false });
  }

  function dispatch(event: AssistantEvent) {
    const active = state.conversation.activeId;
    switch (event.type) {
      case "text": {
        const text = event.text.trim();
        if (text.length > 0) void turn(text, { text });
        return;
      }
      case "pick":
        if (event.messageId !== active || event.pick.field !== "handle") return;
        void turn(event.label, { choice: { handle: event.pick.handle } });
        return;
      case "submit":
        if (event.messageId !== active) return;
        if (deps.submit.kind === "card") void sendCard(deps.submit, event.messageId, event.reason);
        else openConfirm(event.messageId);
        return;
      case "edit":
      case "discard":
        if (event.messageId !== active || inFlight || state.confirming) return;
        set(say({ ...state, conversation: { ...state.conversation, activeId: null } }, event.type === "edit" ? "edit" : "discarded"));
        return;
      case "clear":
        reset(true);
        return;
    }
  }

  function reset(keepLanguage: boolean) {
    generation += 1;
    inFlight = false;
    drafts = new Map();
    const old = serverId;
    serverId = null;
    version = null;
    // Best effort: the server's sweep deletes it after 24 hours anyway.
    if (old) deps.api.end(old).catch(() => undefined);
    set(emptyLiveState(keepLanguage ? state.conversation.language : "en"));
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispatch,
    /** Patient: the confirm step closed with nothing saved. */
    confirmClosed,
    /** Patient: the confirm step saved this appointment (the id the appointment API returned). */
    confirmDone(appointmentId: string) {
      if (deps.submit.kind === "confirm") void confirmDone(deps.submit, appointmentId);
    },
    /** Sign-out, role change or leaving: drop everything and ignore any answer still on its way. */
    dispose() {
      generation += 1;
      inFlight = false;
      drafts = new Map();
      serverId = null;
      version = null;
      listeners.clear();
      state = emptyLiveState();
    },
  };
}

export type AssistantSessionHandle = ReturnType<typeof createAssistantSession>;
