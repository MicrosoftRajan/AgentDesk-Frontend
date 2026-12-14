import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Card, Chip, EmptyState, Tabs } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";
import { updateFilters } from "@/shared/lib/navigate";

import { layoutFor } from "../../../patients/lib/layout";
import { APPROVAL_FILTERS, type ApprovalFilter, type HistoryView, type RequestView } from "../../lib/approvals";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { StatCard } from "../StatCard";
import { HistoryList } from "./HistoryList";
import { RequestList } from "./RequestList";
import { SampleApprovalsBanner } from "./SampleApprovalsBanner";

/* The Approval Center's layout (plan 36b), shared by the sample screen (ApprovalsScreen, demo mode)
and the real cards' screen (plan 70e, LiveApprovalsScreen), so both look the same. Data comes in
through props only: this file never reads the sample store. */

const EMPTY: Record<ApprovalFilter, { title: string; description: string }> = {
  pending: { title: "No requests waiting", description: "New cancellation and reschedule requests from the front desk appear here." },
  approved: { title: "Nothing approved yet", description: "Approved requests appear here." },
  rejected: { title: "Nothing rejected", description: "Rejected requests appear here." },
  expired: { title: "No expired requests", description: "Requests that wait more than 30 minutes expire and appear here." },
  all: { title: "No requests yet", description: "Requests from the front desk appear here." },
};

export function ApprovalsUnavailable({ title = "Approvals" }: { title?: string }) {
  return (
    <View className="flex-1 items-center justify-center p-8">
      <EmptyState
        icon="check-circle"
        title={`${title} aren't available yet`}
        description="They need the approvals backend, which isn't built yet."
      />
    </View>
  );
}

export type ApprovalStats = { pending: number; approved: number; rejected: number; expired: number };

export type ApprovalsViewProps = {
  filter: ApprovalFilter;
  today: string;
  stats: ApprovalStats;
  rows: RequestView[];
  history: { entry: HistoryView; title?: string }[];
  /** Sample data: shows the sample banner (demo mode only). */
  sample: boolean;
};

export function ApprovalsView({ filter, today, stats, rows, history, sample }: ApprovalsViewProps) {
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [tab, setTab] = useState<"requests" | "history">("requests");
  const open = (id: string) => router.push(staffPaths.approval(id));
  const setFilter = (next: ApprovalFilter) => updateFilters(staffPaths.approvals(next));

  const statCards = [
    { label: "Pending", icon: "clock" as const, value: stats.pending, hint: "Waiting for an admin" },
    { label: "Approved", icon: "check-circle" as const, value: stats.approved },
    { label: "Rejected", icon: "close" as const, value: stats.rejected },
    { label: "Expired", icon: "history" as const, value: stats.expired, hint: "Not decided within 30 minutes" },
  ];

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn("mx-auto w-full max-w-[1200px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader title="Approvals" description="Review cancellation and reschedule requests from the front desk." />
      {sample ? <SampleApprovalsBanner /> : null}

      <View className={cn("flex-row gap-3", phone && "flex-wrap")}>
        {statCards.map((s) => (
          <View key={s.label} className={phone ? "min-w-[45%] flex-1" : "min-w-0 flex-1"}>
            <StatCard label={s.label} icon={s.icon} hint={s.hint} stat={{ status: "ready", value: s.value }} />
          </View>
        ))}
      </View>

      <Tabs
        value={tab}
        onChange={setTab}
        accessibilityLabel="Approvals view"
        fill={phone}
        options={[
          { label: "Requests", value: "requests" },
          { label: "History", value: "history" },
        ]}
      />

      {tab === "requests" ? (
        <View className="gap-4">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {APPROVAL_FILTERS.map((f) => (
              <Chip
                key={f.key}
                label={f.key === "pending" ? `${f.label} (${stats.pending})` : f.label}
                selected={filter === f.key}
                onPress={() => setFilter(f.key)}
              />
            ))}
          </ScrollView>
          <Card tone="outline" padding="none">
            {rows.length > 0 ? (
              <RequestList rows={rows} wide={!phone} today={today} onOpen={open} />
            ) : (
              <EmptyState icon="inbox" title={EMPTY[filter].title} description={EMPTY[filter].description} />
            )}
          </Card>
        </View>
      ) : (
        <Card tone="outline" padding="none">
          {history.length > 0 ? (
            <HistoryList items={history} today={today} onOpen={open} />
          ) : (
            <EmptyState icon="history" title="No activity yet" description="Requests and decisions appear here." />
          )}
        </Card>
      )}
    </ScrollView>
  );
}
