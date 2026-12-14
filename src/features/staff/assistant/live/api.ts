import { authedRequest } from "@/shared/api/authed";

import type { LiveApi, ServerCard, ServerConversation, ServerReply } from "./types";

/* Plan 70e: the staff assistant's calls to the plan 70d server. Thin wrappers only: the typed text
goes in the body and nowhere else (never logged, never stored on the device). */

const enc = encodeURIComponent;

export const liveApi: LiveApi = {
  create: () => authedRequest<ServerConversation>("/api/v1/ai/conversations", { method: "POST", body: { surface: "staff" } }),
  get: (id) => authedRequest<ServerConversation & { reply: ServerReply | null }>(`/api/v1/ai/conversations/${enc(id)}`),
  send: (id, body) => authedRequest<{ reply: ServerReply; version: number }>(`/api/v1/ai/conversations/${enc(id)}/messages`, { method: "POST", body }),
  end: (id) => authedRequest<void>(`/api/v1/ai/conversations/${enc(id)}`, { method: "DELETE" }),
  createCard: (body) => authedRequest<ServerCard>("/api/v1/ai/actions", { method: "POST", body }),
};
