import { useCallback } from "react";

import { useRemoteData } from "@/shared/hooks/useRemoteData";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { getCard, listCards } from "../api/ai-actions";

/* Plan 70e §4: real approval cards. Memory only. They refetch in the background on the id-only
`ai_action.changed` event and on reconnect (useRemoteData's `live` covers `connected` and
appointment changes). The server scopes every list: admins get every card, a receptionist their own. */

/** The newest cards (the server's page limit), with counts by status over all of them. */
export const CARD_LIST_SIZE = 100;

export function useApprovalCards() {
  const load = useCallback(() => listCards({ pageSize: CARD_LIST_SIZE }), []);
  const list = useRemoteData(load, { live: true });
  useLiveEvent("ai_action.changed", list.refresh);
  return list;
}

export function useApprovalCard(id: string) {
  const load = useCallback(() => getCard(id), [id]);
  const card = useRemoteData(load, { live: true });
  const { refresh } = card;
  useLiveEvent(
    "ai_action.changed",
    useCallback((e: { actionId: string }) => (e.actionId === id ? refresh() : undefined), [id, refresh]),
  );
  return card;
}

/** The nav badge: pending cards (admin: all; receptionist: their own). 0 while off or not loaded. */
export function usePendingCardCount(enabled: boolean): number {
  const load = useCallback(() => (enabled ? listCards({ status: "pending", pageSize: 1 }) : Promise.resolve(null)), [enabled]);
  const counts = useRemoteData(load, { live: true });
  useLiveEvent("ai_action.changed", counts.refresh);
  return counts.status === "ready" && counts.data ? counts.data.counts.pending : 0;
}
