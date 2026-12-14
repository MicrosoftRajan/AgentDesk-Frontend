import { authedRequest } from "@/shared/api/authed";
import type { ConfirmSubmit, ConversationApi, ServerConversation, ServerReply } from "@/shared/assistant/live/types";

/* Plan 70g: the patient assistant's calls to the server. Thin wrappers only: the typed text goes in
the body and nowhere else (never logged, never stored on the device). */

const enc = encodeURIComponent;

export const patientConversationApi: ConversationApi = {
  create: () => authedRequest<ServerConversation>("/api/v1/ai/conversations", { method: "POST", body: { surface: "patient" } }),
  get: (id) => authedRequest<ServerConversation & { reply: ServerReply | null }>(`/api/v1/ai/conversations/${enc(id)}`),
  send: (id, body) => authedRequest<{ reply: ServerReply; version: number }>(`/api/v1/ai/conversations/${enc(id)}/messages`, { method: "POST", body }),
  end: (id) => authedRequest<void>(`/api/v1/ai/conversations/${enc(id)}`, { method: "DELETE" }),
};

/** After the patient's own Confirm: the server matches the saved visit to the draft and answers. */
export const patientConfirmSubmit: ConfirmSubmit = {
  kind: "confirm",
  committed: (id, body) =>
    authedRequest<{ reply: ServerReply; version: number }>(`/api/v1/ai/conversations/${enc(id)}/committed`, { method: "POST", body }),
};
