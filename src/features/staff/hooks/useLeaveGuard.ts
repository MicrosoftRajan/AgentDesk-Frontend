import { usePreventRemove } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { setLeaveGuard } from "@/shared/lib/leave-guard";

/**
 * Plan 48c. While `dirty`, leaving the screen asks first:
 * - back gestures, the browser back button, and closing or reloading the browser tab (usePreventRemove);
 * - shell navigation (sidebar, bottom tabs, profile menu) through guardedNavigate;
 * - the screen's own buttons, by calling `confirmLeave(go)`.
 * `pending` is non-null while the "unsaved changes" dialog should show. `leave()` drops the draft and
 * continues; `stay()` closes the dialog.
 */
export function useLeaveGuard(dirty: boolean) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const guarding = dirty && leaving === null;

  usePreventRemove(guarding, ({ repeat }) => setPending(() => repeat));

  useEffect(() => {
    if (!guarding) return;
    return setLeaveGuard((proceed) => {
      setPending(() => proceed);
      return true;
    });
  }, [guarding]);

  // A screen that stayed mounted after leaving (nothing navigated) guards again from its next edit.
  useEffect(() => {
    if (!dirty) setLeaving(null);
  }, [dirty]);

  // Continue only after prevention is off for this render, as usePreventRemove requires.
  useEffect(() => {
    if (!leaving) return;
    leaving();
  }, [leaving]);

  const confirmLeave = useCallback(
    (go: () => void) => {
      if (guarding) setPending(() => go);
      else go();
    },
    [guarding],
  );

  return {
    pending: pending !== null,
    confirmLeave,
    stay: () => setPending(null),
    leave: () => {
      const go = pending;
      setPending(null);
      if (go) setLeaving(() => go);
    },
  };
}
