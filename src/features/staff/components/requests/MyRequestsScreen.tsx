import { router } from "expo-router";

import { clinicNow } from "../../../patients/lib/clinic-time";
import { useNow } from "../../hooks/useNow";
import { useActor, useStaffDemoState } from "../../hooks/useStaffDemo";
import { toRequestView, type ApprovalFilter } from "../../lib/approvals";
import { myRequestCounts, myRequests } from "../../lib/requests";
import { staffPaths } from "../../paths";
import { ApprovalsUnavailable } from "../approvals/ApprovalsView";
import { MyRequestsView } from "./MyRequestsView";

/* Receptionist: My requests (plan 36c).
- Lists only the requests this signed-in receptionist sent (strict ownership).
- A new receptionist starts with an empty list.
- MyRequestsScreen: demo mode, sample data; status comes from the shared store, so an admin's
  decision appears here at once.
- MyRequestsView: the layout, shared with the real cards' screen (plan 70e). Real cards come only
  from AgentDesk AI, so it has no "New request" form (70e Q1). */

export function MyRequestsScreen({ filter }: { filter: ApprovalFilter }) {
  const state = useStaffDemoState();
  const actor = useActor("receptionist");
  const now = useNow(30_000);

  if (!state || !actor) return <ApprovalsUnavailable title="Requests" />;

  return (
    <MyRequestsView
      filter={filter}
      today={clinicNow(now).date}
      counts={myRequestCounts(state, actor.userId)}
      rows={myRequests(state, actor.userId, filter).map((r) => toRequestView(state, r, actor, now))}
      onNewRequest={() => router.push(staffPaths.newRequest())}
      sample
    />
  );
}

