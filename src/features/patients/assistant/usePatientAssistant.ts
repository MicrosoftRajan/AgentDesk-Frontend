import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { newMessageId } from "@/shared/assistant/live/ids";
import { createAssistantSession, type Confirming } from "@/shared/assistant/live/session";
import { PATIENT_STARTERS } from "@/shared/assistant/starters";
import { liveText, PATIENT_NOTICE } from "@/shared/assistant/live/texts";
import type { AssistantSession } from "@/shared/assistant/view-model";

import { patientConfirmSubmit, patientConversationApi } from "./api";
import { PATIENT_SUGGESTIONS } from "./confirm";

/* Plan 70g: the live patient assistant for one screen visit. Memory only: leaving the screen or
signing out disposes it, and the server's own row is deleted 24 hours after its last activity. */

const noFreeCheck = () => null;

export type PatientAssistant = AssistantSession & {
  /** The draft whose Confirm step is open, if any. */
  confirming: Confirming | null;
  confirmClosed: () => void;
  confirmDone: (appointmentId: string) => void;
};

export function usePatientAssistant(): PatientAssistant {
  const [session] = useState(() => createAssistantSession({ api: patientConversationApi, submit: patientConfirmSubmit, newId: newMessageId }));
  useEffect(() => () => session.dispose(), [session]);
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const lang = state.conversation.language;

  return useMemo(
    () => ({
      conversation: state.conversation,
      dispatch: session.dispatch,
      intro: liveText(lang, "patientIntro"),
      suggestions: [...PATIENT_SUGGESTIONS],
      starters: PATIENT_STARTERS,
      notice: PATIENT_NOTICE,
      busy: state.busy,
      // The appointment API re-checks the time when the patient confirms.
      previewFree: noFreeCheck,
      confirming: state.confirming,
      confirmClosed: session.confirmClosed,
      confirmDone: session.confirmDone,
    }),
    [state, session, lang],
  );
}
