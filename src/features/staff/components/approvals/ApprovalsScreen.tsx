import { clinicNow } from "../../../patients/lib/clinic-time";
import { requestStats } from "../../demo/rules";
import { useNow } from "../../hooks/useNow";
import { useActor, useExpiryTicker, useStaffDemoState } from "../../hooks/useStaffDemo";
import { KIND_LABELS, filterRequests, recentHistory, toRequestView, type ApprovalFilter } from "../../lib/approvals";
import { ApprovalsUnavailable, ApprovalsView } from "./ApprovalsView";

export { ApprovalsUnavailable } from "./ApprovalsView";

/* Admin Approval Center: the queue (plan 36b).
- ApprovalsScreen: development demo mode, sample data from the shared staff store; decisions change
  only sample visits. With demo mode off it says the feature isn't available.
- ApprovalsView: the layout, shared with the real cards' screen (plan 70e, LiveApprovalsScreen), so
  both look the same. */

export function ApprovalsScreen({ filter }: { filter: ApprovalFilter }) {
  const state = useStaffDemoState();
  const actor = useActor("admin");
  const now = useNow(30_000);
  useExpiryTicker();

  if (!state || !actor) return <ApprovalsUnavailable />;

  const titles = new Map(
    state.requests.map((r) => {
      const visit = r.visitId ? state.visits.find((v) => v.id === r.visitId) : undefined;
      const patientId = visit?.patientId ?? r.booking?.patientId;
      const patient = patientId ? state.patients.find((p) => p.id === patientId) : undefined;
      return [r.id, `${KIND_LABELS[r.kind]} · ${patient?.fullName ?? "Unknown patient"}`];
    }),
  );

  return (
    <ApprovalsView
      filter={filter}
      today={clinicNow(now).date}
      stats={requestStats(state)}
      rows={filterRequests(state, filter).map((r) => toRequestView(state, r, actor, now))}
      history={recentHistory(state, actor).map((entry) => ({ entry, title: titles.get(entry.requestId) }))}
      sample
    />
  );
}

