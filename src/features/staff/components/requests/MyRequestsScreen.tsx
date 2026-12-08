import { router } from "expo-router";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Button, Card, Chip, EmptyState } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { clinicNow } from "../../../patients/lib/clinic-time";
import { layoutFor } from "../../../patients/lib/layout";
import { useNow } from "../../hooks/useNow";
import { useActor, useStaffDemoState } from "../../hooks/useStaffDemo";
import { APPROVAL_FILTERS, toRequestView, type ApprovalFilter } from "../../lib/approvals";
import { myRequestCounts, myRequests } from "../../lib/requests";
import { staffPaths } from "../../paths";
import { ApprovalsUnavailable } from "../approvals/ApprovalsScreen";
import { RequestList } from "../approvals/RequestList";
import { SampleApprovalsBanner } from "../approvals/SampleApprovalsBanner";
import { PageHeader } from "../PageHeader";

/* Receptionist: My requests (plan 36c). Development demo mode only (sample data).
- Lists only the requests this signed-in receptionist sent (strict ownership).
- A new receptionist starts with an empty list.
- Status comes from the shared store, so an admin's decision appears here at once. */

const EMPTY: Record<ApprovalFilter, { title: string; description: string }> = {
  pending: { title: "Nothing waiting", description: "Requests you send wait here until an admin decides." },
  approved: { title: "Nothing approved yet", description: "Requests an admin approves appear here." },
  rejected: { title: "Nothing rejected", description: "Requests an admin rejects appear here, with their note." },
  expired: { title: "No expired requests", description: "A request not decided within 30 minutes expires." },
  all: { title: "You haven't sent any requests yet", description: "Ask an admin to cancel or move a sample visit." },
};

export function MyRequestsScreen({ filter }: { filter: ApprovalFilter }) {
  const state = useStaffDemoState();
  const actor = useActor("receptionist");
  const now = useNow(30_000);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";

  if (!state || !actor) return <ApprovalsUnavailable title="Requests" />;

  const today = clinicNow(now).date;
  const counts = myRequestCounts(state, actor.userId);
  const rows = myRequests(state, actor.userId, filter).map((r) => toRequestView(state, r, actor, now));
  const newRequest = () => router.push(staffPaths.newRequest());
  const empty = counts.total === 0 ? EMPTY.all : EMPTY[filter];

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn("mx-auto w-full max-w-[1200px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="My requests"
        description="Cancellations and new times you've asked an admin to approve."
        actions={<Button title="New request" size="md" onPress={newRequest} className={phone ? "w-full" : undefined} />}
      />
      <SampleApprovalsBanner />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {APPROVAL_FILTERS.map((f) => {
          const n = f.key === "all" ? counts.total : counts[f.key];
          return (
            <Chip
              key={f.key}
              label={`${f.label} (${n})`}
              selected={filter === f.key}
              onPress={() => router.replace(staffPaths.requests(f.key))}
            />
          );
        })}
      </ScrollView>

      <Card tone="outline" padding="none">
        {rows.length > 0 ? (
          <RequestList rows={rows} wide={!phone} today={today} onOpen={(id) => router.push(staffPaths.request(id))} personColumn="decidedBy" />
        ) : (
          <View>
            <EmptyState
              icon="send"
              title={empty.title}
              description={empty.description}
              action={counts.total === 0 ? <Button title="New request" variant="secondary" size="md" onPress={newRequest} /> : undefined}
            />
          </View>
        )}
      </Card>
    </ScrollView>
  );
}
