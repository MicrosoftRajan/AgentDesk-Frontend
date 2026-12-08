import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Card, Chip, EmptyState, Tabs } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { clinicNow } from "../../../patients/lib/clinic-time";
import { layoutFor } from "../../../patients/lib/layout";
import { requestStats } from "../../demo/rules";
import { useNow } from "../../hooks/useNow";
import { useActor, useExpiryTicker, useStaffDemoState } from "../../hooks/useStaffDemo";
import {
  APPROVAL_FILTERS,
  KIND_LABELS,
  filterRequests,
  recentHistory,
  toRequestView,
  type ApprovalFilter,
} from "../../lib/approvals";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { StatCard } from "../StatCard";
import { HistoryList } from "./HistoryList";
import { RequestList } from "./RequestList";
import { SampleApprovalsBanner } from "./SampleApprovalsBanner";

/* Admin Approval Center: the queue (plan 36b). Development demo mode only: every request here is
sample data from the shared staff store, and decisions change only sample visits. With demo mode
off, the screen says the feature needs the approvals backend. */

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

export function ApprovalsScreen({ filter }: { filter: ApprovalFilter }) {
  const state = useStaffDemoState();
  const actor = useActor("admin");
  const now = useNow(30_000);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [tab, setTab] = useState<"requests" | "history">("requests");
  useExpiryTicker();

  if (!state || !actor) return <ApprovalsUnavailable />;

  const today = clinicNow(now).date;
  const stats = requestStats(state);
  const rows = filterRequests(state, filter).map((r) => toRequestView(state, r, actor, now));
  const titles = new Map(
    state.requests.map((r) => {
      const visit = r.visitId ? state.visits.find((v) => v.id === r.visitId) : undefined;
      const patientId = visit?.patientId ?? r.booking?.patientId;
      const patient = patientId ? state.patients.find((p) => p.id === patientId) : undefined;
      return [r.id, `${KIND_LABELS[r.kind]} · ${patient?.fullName ?? "Unknown patient"}`];
    }),
  );
  const open = (id: string) => router.push(staffPaths.approval(id));
  const setFilter = (next: ApprovalFilter) => router.replace(staffPaths.approvals(next));

  const statCards = [
    { label: "Pending", icon: "clock" as const, value: stats.pending, hint: "Waiting for an admin" },
    { label: "Approved", icon: "check-circle" as const, value: stats.approved },
    { label: "Rejected", icon: "close" as const, value: stats.rejected },
    { label: "Expired", icon: "history" as const, value: stats.expired, hint: "Not decided within 30 minutes" },
  ];

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn("mx-auto w-full max-w-[1200px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader title="Approvals" description="Review cancellation and reschedule requests from the front desk." />
      <SampleApprovalsBanner />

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
          {state.history.length > 0 ? (
            <HistoryList
              items={recentHistory(state, actor).map((entry) => ({ entry, title: titles.get(entry.requestId) }))}
              today={today}
              onOpen={open}
            />
          ) : (
            <EmptyState icon="history" title="No activity yet" description="Requests and decisions appear here." />
          )}
        </Card>
      )}
    </ScrollView>
  );
}
