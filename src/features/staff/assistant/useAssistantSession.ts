import { useCallback, useMemo, useRef, useState } from "react";

import { staffDemo } from "../demo";
import type { Actor, StaffRole } from "../demo/types";
import { newConversation, respond, type AssistantEvent, type Conversation } from "./engine";

/* One AgentDesk AI conversation (plan 36d). It lives in React state only: never written to the
device, never sent to a server, never logged. The mount keys it by user and role, so signing out
or switching role throws it away. */

export function useAssistantSession(userId: string, role: StaffRole) {
  const actor = useMemo<Actor>(() => ({ userId, role }), [userId, role]);
  const [conversation, setConversation] = useState<Conversation>(() => newConversation());
  // The latest conversation, so a fast double tap can't run Submit twice on the same preview.
  const latest = useRef(conversation);

  const dispatch = useCallback(
    (event: AssistantEvent) => {
      const store = staffDemo();
      if (!store) return;
      const next = respond(latest.current, event, {
        state: store.getSnapshot(),
        now: new Date(),
        actor,
        submit: (input) => store.submit(input, actor),
      });
      if (next === latest.current) return;
      latest.current = next;
      setConversation(next);
    },
    [actor],
  );

  return { conversation, dispatch, actor };
}
