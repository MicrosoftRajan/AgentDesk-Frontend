import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { STAFF_STARTERS } from "@/shared/assistant/starters";

import type { FrontDeskRole } from "../../nav";
import type { AssistantSession } from "../view-model";
import { liveApi } from "./api";
import { newMessageId } from "./ids";
import { createLiveSession } from "./session";
import { LIVE_NOTICE, liveText } from "./texts";

/* Plan 70e: the live AgentDesk AI session for one staff member and role. Memory only: the mount is
keyed by user and role, so signing out or switching role disposes it. */

const noFreeCheck = () => null;

export function useLiveAssistant(role: FrontDeskRole): AssistantSession {
  const [session] = useState(() => createLiveSession({ api: liveApi, role, newId: newMessageId }));
  useEffect(() => () => session.dispose(), [session]);
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const lang = state.conversation.language;

  return useMemo(
    () => ({
      conversation: state.conversation,
      dispatch: session.dispatch,
      intro: liveText(lang, "intro"),
      // No sample names to suggest, and the app never invents patients or doctors.
      suggestions: [],
      // Plan 71: generic "Try asking" cards, each mapped to a real server tool; no names.
      starters: STAFF_STARTERS,
      notice: LIVE_NOTICE,
      busy: state.busy,
      // The server re-checks the time when the card is sent and again when it is approved.
      previewFree: noFreeCheck,
    }),
    [state, session, lang],
  );
}
