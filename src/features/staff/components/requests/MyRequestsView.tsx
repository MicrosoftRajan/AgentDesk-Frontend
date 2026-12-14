import { router } from "expo-router";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Button, Card, Chip, EmptyState } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";
import { updateFilters } from "@/shared/lib/navigate";

import { layoutFor } from "../../../patients/lib/layout";
import { APPROVAL_FILTERS, type ApprovalFilter, type RequestView } from "../../lib/approvals";
import { staffPaths } from "../../paths";
import { RequestList } from "../approvals/RequestList";
import { SampleApprovalsBanner } from "../approvals/SampleApprovalsBanner";
import { PageHeader } from "../PageHeader";

/* My requests' layout (plan 36c), shared by the sample screen (MyRequestsScreen, demo mode) and the
real cards' screen (plan 70e). Real cards come only from AgentDesk AI, so the real screen has no
"New request" form (70e Q1). Data comes in through props only: this file never reads the sample store. */

const EMPTY: Record<ApprovalFilter, { title: string; description: string }> = {
  pending: { title: "Nothing waiting", description: "Requests you send wait here until an admin decides." },
  approved: { title: "Nothing approved yet", description: "Requests an admin approves appear here." },
  rejected: { title: "Nothing rejected", description: "Requests an admin rejects appear here, with their note." },
  expired: { title: "No expired requests", description: "A request not decided within 30 minutes expires." },
  all: { title: "You haven't sent any requests yet", description: "Ask an admin to cancel or move a sample visit." },
};

export type MyRequestsViewProps = {
  filter: ApprovalFilter;
  today: string;
  counts: { pending: number; approved: number; rejected: number; expired: number; total: number };
  rows: RequestView[];
  /** The manual request form. Demo mode only (70e Q1); null hides its buttons. */
  onNewRequest: (() => void) | null;
  /** Sample data: shows the sample banner (demo mode only). */
  sample: boolean;
};

const EMPTY_ALL_LIVE = { title: "You haven't sent any requests yet", description: "Bookings, new times and cancellations you send from AgentDesk AI appear here." };

export function MyRequestsView({ filter, today, counts, rows, onNewRequest, sample }: MyRequestsViewProps) {
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const empty = counts.total === 0 ? (onNewRequest ? EMPTY.all : EMPTY_ALL_LIVE) : EMPTY[filter];

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn("mx-auto w-full max-w-[1200px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="My requests"
        description="Cancellations and new times you've asked an admin to approve."
        actions={onNewRequest ? <Button title="New request" size="md" onPress={onNewRequest} className={phone ? "w-full" : undefined} /> : undefined}
      />
      {sample ? <SampleApprovalsBanner /> : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {APPROVAL_FILTERS.map((f) => {
          const n = f.key === "all" ? counts.total : counts[f.key];
          return (
            <Chip
              key={f.key}
              label={`${f.label} (${n})`}
              selected={filter === f.key}
              onPress={() => updateFilters(staffPaths.requests(f.key))}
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
              action={counts.total === 0 && onNewRequest ? <Button title="New request" variant="secondary" size="md" onPress={onNewRequest} /> : undefined}
            />
          </View>
        )}
      </Card>
    </ScrollView>
  );
}
