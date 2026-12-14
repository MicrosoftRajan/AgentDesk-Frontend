import { clinicNow } from "../../../patients/lib/clinic-time";
import { staffDemo } from "../../demo";
import { useNow } from "../../hooks/useNow";
import { useActor, useExpiryTicker, useStaffDemoState } from "../../hooks/useStaffDemo";
import { historyFor, refusalMessage, toRequestView } from "../../lib/approvals";
import { ownRequest } from "../../lib/requests";
import type { FrontDeskRole } from "../../nav";
import { ApprovalDetailView, RequestNotFound } from "./ApprovalDetailView";
import { ApprovalsUnavailable } from "./ApprovalsView";

/* One approval request (plan 36b).
- Plan 36c: receptionists open this screen too (`role="receptionist"`), for their own requests only.
  Someone else's request is "not found", and they never get Approve or Reject.
- Approve and Reject show only when this admin may decide.
- The store (or, for real cards, the server) re-checks every rule (role, own request, expiry,
  duplicates, the slot), so a refusal is shown inline rather than trusted to the buttons alone.
- ApprovalDetailScreen is the sample-data screen (demo mode). ApprovalDetailView is the layout, shared
  with the real cards' screen (plan 70e, LiveApprovalDetailScreen), so both look the same. */

export function ApprovalDetailScreen({ id, role = "admin" }: { id: string; role?: FrontDeskRole }) {
  const state = useStaffDemoState();
  const actor = useActor(role);
  const now = useNow(15_000);
  useExpiryTicker();

  if (!state || !actor) return <ApprovalsUnavailable title={role === "admin" ? "Approvals" : "Requests"} />;

  const request = role === "admin" ? state.requests.find((r) => r.id === id) : ownRequest(state, actor.userId, id);
  if (!request) return <RequestNotFound role={role} description="It may have been from an earlier session. Sample requests reset when the app reloads." />;

  const decide = async (kind: "approve" | "reject", note: string) => {
    const store = staffDemo();
    if (!store) return null;
    const result = kind === "approve" ? store.approve(request.id, actor) : store.reject(request.id, actor, note);
    return result.ok ? null : refusalMessage(result);
  };

  return (
    <ApprovalDetailView
      view={toRequestView(state, request, actor, now)}
      role={role}
      today={clinicNow(now).date}
      history={historyFor(state, request.id, actor).map((entry) => ({ entry }))}
      visitReason={(request.visitId ? state.visits.find((v) => v.id === request.visitId)?.reason : request.reason) ?? "Not given"}
      onDecide={decide}
      sample
    />
  );
}

