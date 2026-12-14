/* Plan 70e: the plan 70d server's shapes, as the staff app reads them. Types only. The conversation
shapes moved to src/shared/assistant/live/types.ts in plan 70g; the staff API adds approval cards. */
import type { ServerCard } from "../../api/ai-types.ts";
import type { ConversationApi } from "../../../../shared/assistant/live/types.ts";

export type { ServerCard, ServerCardStatus, ServerStatus } from "../../api/ai-types.ts";
export type {
  ApiFailure,
  ConversationApi,
  MessageBody,
  ServerChoice,
  ServerConversation,
  ServerDraft,
  ServerReply,
} from "../../../../shared/assistant/live/types.ts";
export { isApiFailure } from "../../../../shared/assistant/live/types.ts";

/** The calls the staff live session makes. Injected, so tests can drive the session without a server. */
export type LiveApi = ConversationApi & {
  createCard(body: { draftToken: string; reason?: string }): Promise<ServerCard>;
};
