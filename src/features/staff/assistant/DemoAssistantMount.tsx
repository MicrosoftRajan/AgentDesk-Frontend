import { useCallback, useMemo } from "react";

import { useNow } from "../hooks/useNow";
import { useStaffDemoState } from "../hooks/useStaffDemo";
import { AssistantLayer, type AssistantMountProps } from "./AssistantMount";
import { previewStillFree, suggestions, type Preview } from "./engine";
import { reply } from "./replies";
import { useAssistantSession } from "./useAssistantSession";
import type { AssistantSession, PreviewView } from "./view-model";

export { AssistantLauncher } from "./AssistantMount";

/* The sample-data AgentDesk AI (plan 36d), unchanged since plan 70e only moved its data into props.
StaffShell loads this file only behind the literal demo guard, so the engine, its word lists and the
sample store are never in a production bundle. */

export const DEMO_NOTICE = {
  badge: "Sample data",
  banner: "Preview with sample data. No AI model is connected. Booking, reschedule and cancellation become requests that an admin must approve.",
} as const;

function useDemoSession(userId: string, role: AssistantMountProps["role"]): AssistantSession {
  const { conversation, dispatch } = useAssistantSession(userId, role);
  const state = useStaffDemoState();
  const now = useNow(30_000);
  const lang = conversation.language;

  // Every engine preview carries its request input; the panel hands back the same object.
  const previewFree = useCallback((preview: PreviewView) => (state ? previewStillFree(state, preview as Preview, now) : null), [state, now]);

  return useMemo(
    () => ({
      conversation,
      dispatch,
      intro: reply(lang, "help"),
      suggestions: state ? suggestions(state, now, lang) : [],
      notice: DEMO_NOTICE,
      busy: false,
      previewFree,
    }),
    [conversation, dispatch, lang, state, now, previewFree],
  );
}

function DemoSession({ userId, role, open, onClose }: AssistantMountProps) {
  const session = useDemoSession(userId, role);
  return <AssistantLayer role={role} session={session} open={open} onClose={onClose} />;
}

/** Keyed by user and role: a different staff member or role starts a fresh conversation. */
export function AssistantMount(props: AssistantMountProps) {
  return <DemoSession key={`${props.userId}:${props.role}`} {...props} />;
}
