import { useCallback } from "react";

import { useRemoteData } from "@/shared/hooks/useRemoteData";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { fetchAiStatus } from "../api/ai-actions";
import { aiAvailability, type AiAvailability } from "../lib/ai-availability";

/* Plan 70e §3: is the live assistant, and are approval cards, available? Asked once per staff session
and again on reconnect. Off when the app switch is off (Q4): then nothing is asked at all. A failed
call counts as "not available", so the screens fall back to what they show today. */

export function useAiStatus(role: string, switchOn: boolean): AiAvailability {
  const load = useCallback(() => (switchOn ? fetchAiStatus() : Promise.resolve(null)), [switchOn]);
  const status = useRemoteData(load);
  useLiveEvent("connected", status.refresh);
  return aiAvailability({ switchOn, role, status: status.status === "ready" ? status.data : null });
}
