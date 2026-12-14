/* Plan 70e §2: the staff live AgentDesk AI conversation. The session itself moved to
src/shared/assistant/live/session.ts in plan 70g, so the patient assistant shares it; here it runs in
"card" mode: a draft's Send for approval sends the draft token once, and only an admin's approval
changes a record. Same signature and behaviour as before the move. */
import type { FrontDeskRole } from "../../nav.ts";
import { createAssistantSession } from "../../../../shared/assistant/live/session.ts";
import type { LiveApi } from "./types.ts";

export {
  emptyLiveState,
  IN_PROGRESS_RETRIES,
  IN_PROGRESS_WAIT_MS,
  type LiveMessage,
  type LiveState,
} from "../../../../shared/assistant/live/session.ts";

export type LiveSessionDeps = {
  api: LiveApi;
  role: FrontDeskRole;
  /** A uuid v4 for each message's clientMessageId. */
  newId: () => string;
  /** Pause before re-asking for a reply that is still being written. */
  wait?: (ms: number) => Promise<void>;
};

export function createLiveSession(deps: LiveSessionDeps) {
  const { api, role, newId, wait } = deps;
  return createAssistantSession({
    api,
    newId,
    wait,
    submit: {
      kind: "card",
      createCard: (body) => api.createCard(body),
      submittedKey: role === "admin" ? "submittedAdmin" : "submittedReceptionist",
    },
  });
}

export type LiveSession = ReturnType<typeof createLiveSession>;
