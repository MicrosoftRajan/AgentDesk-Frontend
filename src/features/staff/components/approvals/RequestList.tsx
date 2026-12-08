import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatVisit } from "../../../patients/lib/clinic-time";
import { expiryLabel, KIND_LABELS, type RequestView } from "../../lib/approvals";
import { RequestKindBadge } from "./RequestKindBadge";
import { RequestStatusBadge } from "./RequestStatusBadge";

/* Approval requests (plan 36b): a table on wide screens, cards on phones. Each row opens the request.
Shows the patient, doctor and times only: no phone numbers or notes. */

type Props = {
  rows: readonly RequestView[];
  wide: boolean;
  today: string;
  onOpen: (id: string) => void;
  /** Plan 36c: the receptionist's own list shows who decided instead of who sent it. */
  personColumn?: "sentBy" | "decidedBy";
};

const patientOf = (v: RequestView) => v.patient?.fullName ?? "Unknown patient";
const visitOf = (v: RequestView, today: string) =>
  v.original ? formatVisit(v.original.date, v.original.startTime, today) : v.kind === "book" ? "New booking" : "—";
const requestedOf = (v: RequestView, today: string) =>
  v.kind !== "cancel" && v.requested ? `→ ${formatVisit(v.requested.date, v.requested.startTime, today)}` : null;

export function RequestList({ rows, wide, today, onOpen, personColumn = "sentBy" }: Props) {
  return (
    <View accessibilityRole="list">
      {wide ? (
        <View className="flex-row gap-4 border-b border-border bg-surface-secondary px-5 py-2">
          <Text variant="caption" className="w-32 uppercase">Type</Text>
          <Text variant="caption" className="flex-1 uppercase">Patient</Text>
          <Text variant="caption" className="flex-1 uppercase">Doctor</Text>
          <Text variant="caption" className="w-48 uppercase">Visit</Text>
          <Text variant="caption" className="w-32 uppercase">{personColumn === "sentBy" ? "Sent by" : "Decided by"}</Text>
          <Text variant="caption" className="w-40 uppercase">Status</Text>
          <View className="w-5" />
        </View>
      ) : null}
      {rows.map((v, i) => (
        <Row key={v.id} view={v} today={today} onOpen={onOpen} className={cn(i > 0 && "border-t border-border")}>
          {wide ? <TableRow view={v} today={today} person={personColumn} /> : <CardRow view={v} today={today} />}
        </Row>
      ))}
    </View>
  );
}

function Row({ view, today, onOpen, className, children }: { view: RequestView; today: string; onOpen: (id: string) => void; className?: string; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${KIND_LABELS[view.kind]} request for ${patientOf(view)}, ${visitOf(view, today)}, ${view.status}. Open request`}
      onPress={() => onOpen(view.id)}
      className={cn(
        className,
        "web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent",
      )}
    >
      {children}
    </Pressable>
  );
}

function StatusCell({ view }: { view: RequestView }) {
  const expiry = view.expiresInMs !== null ? expiryLabel(view.expiresInMs) : null;
  return (
    <View className="gap-1">
      <RequestStatusBadge status={view.status} />
      {expiry ? (
        <Text variant="caption" tone={expiry.urgent ? "danger" : "secondary"} numberOfLines={1}>
          {expiry.text}
        </Text>
      ) : null}
    </View>
  );
}

function TableRow({ view, today, person }: { view: RequestView; today: string; person: "sentBy" | "decidedBy" }) {
  const requested = requestedOf(view, today);
  return (
    <View className="flex-row items-center gap-4 px-5 py-3">
      <View className="w-32">
        <RequestKindBadge kind={view.kind} />
      </View>
      <Text variant="body-sm" numberOfLines={1} className="min-w-0 flex-1 font-inter-medium">
        {patientOf(view)}
      </Text>
      <View className="min-w-0 flex-1">
        <Text variant="body-sm" numberOfLines={1}>
          {view.doctor?.fullName ?? "—"}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {view.doctor?.specialization ?? ""}
        </Text>
      </View>
      <View className="w-48">
        <Text variant="body-sm" numberOfLines={1}>
          {visitOf(view, today)}
        </Text>
        {requested ? (
          <Text variant="caption" tone="accent" numberOfLines={1}>
            {requested}
          </Text>
        ) : null}
      </View>
      <Text variant="body-sm" tone="secondary" numberOfLines={1} className="w-32">
        {person === "sentBy" ? view.requestedByLabel : (view.decidedByLabel ?? "—")}
      </Text>
      <View className="w-40">
        <StatusCell view={view} />
      </View>
      <Icon name="chevron-right" size="sm" tone="tertiary" />
    </View>
  );
}

function CardRow({ view, today }: { view: RequestView; today: string }) {
  const requested = requestedOf(view, today);
  return (
    <View className="gap-1.5 px-5 py-3.5">
      <View className="flex-row items-start gap-3">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="label" numberOfLines={1}>
            {patientOf(view)}
          </Text>
          <RequestKindBadge kind={view.kind} />
        </View>
        <StatusCell view={view} />
      </View>
      <Text variant="body-sm" tone="secondary" numberOfLines={1}>
        {visitOf(view, today)} · {view.doctor?.fullName ?? "—"}
      </Text>
      {requested ? (
        <Text variant="body-sm" tone="accent" numberOfLines={1}>
          {requested}
        </Text>
      ) : null}
    </View>
  );
}
