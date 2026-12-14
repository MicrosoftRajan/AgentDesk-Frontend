import { View } from "react-native";

import type { DemoMedicalRecord, DemoNotification, DemoPayment, DemoPrescription } from "@/features/patients/fixtures";
import { Badge, Card, Icon, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";

import { DemoListScreen, formatFixtureDate } from "./DemoListScreen";

/* Read-only demo screens (plan 31). No downloads, no payments, no unread badge elsewhere:
every card says "Sample" and the screen carries the SampleDataBanner. */

const NOTIFICATION_ICON: Record<DemoNotification["category"], IconName> = {
  reminder: "clock",
  profile: "user",
  announcement: "info",
  prescription: "prescription",
  report: "records",
};

export function DemoNotificationsScreen({ items }: { items: DemoNotification[] }) {
  return (
    <DemoListScreen title="Notifications" icon="bell-empty" emptyTitle="No notifications" count={items.length}>
      {items.map((n) => (
        <Card key={n.id} tone="outline" className="flex-row gap-3">
          <View className="size-10 items-center justify-center rounded-full bg-surface-secondary">
            <Icon name={NOTIFICATION_ICON[n.category]} tone="secondary" />
          </View>
          <View className="flex-1 gap-1">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text variant="label" className="shrink">
                {n.title}
              </Text>
              {n.isRead ? null : <Badge label="New · sample" tone="accent" />}
            </View>
            <Text variant="body-sm" tone="secondary">
              {n.message}
            </Text>
            <Text variant="caption">{formatFixtureDate(n.createdAt)}</Text>
          </View>
        </Card>
      ))}
    </DemoListScreen>
  );
}

const RECORD_LABEL: Record<DemoMedicalRecord["category"], string> = {
  "blood-test": "Blood test",
  "general-health": "General health",
  diagnostic: "Diagnostic",
  "consultation-summary": "Consultation summary",
};

export function DemoRecordsScreen({ items }: { items: DemoMedicalRecord[] }) {
  return (
    <DemoListScreen title="Medical Records" icon="records" emptyTitle="No records" count={items.length}>
      {items.map((r) => (
        <Card key={r.id} tone="outline" className="gap-2">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-0.5">
              <Text variant="label">{r.title}</Text>
              <Text variant="caption">
                {RECORD_LABEL[r.category]} · {formatFixtureDate(r.recordDate)}
              </Text>
            </View>
            <Badge label={r.status} tone="neutral" />
          </View>
          <Text variant="body-sm" tone="secondary">
            {r.description}
          </Text>
          {r.fileName ? <Text variant="caption">{`${r.fileName} — no file attached (sample)`}</Text> : null}
        </Card>
      ))}
    </DemoListScreen>
  );
}

export function DemoPrescriptionsScreen({ items }: { items: DemoPrescription[] }) {
  return (
    <DemoListScreen title="Prescriptions" icon="prescription" emptyTitle="No prescriptions" count={items.length}>
      {items.map((p) => (
        <Card key={p.id} tone="outline" className="gap-3">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-0.5">
              <Text variant="label">{p.displayTitle}</Text>
              <Text variant="caption">
                {formatFixtureDate(p.prescribedDate)} · {p.prescriberLabel}
              </Text>
            </View>
            <Badge label={p.status} tone="neutral" />
          </View>
          <View className="gap-2 rounded-md bg-surface-secondary p-3">
            {p.medicines.map((m) => (
              <View key={m.genericName} className="gap-0.5">
                <Text variant="body-sm" className="font-inter-medium">
                  {m.genericName}
                </Text>
                <Text variant="caption">{m.note}</Text>
              </View>
            ))}
          </View>
        </Card>
      ))}
    </DemoListScreen>
  );
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function DemoPaymentsScreen({ items }: { items: DemoPayment[] }) {
  return (
    <DemoListScreen title="Payments" icon="payment" emptyTitle="No payments" count={items.length} strongBanner>
      {items.map((p) => (
        <Card key={p.id} tone="outline" className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-0.5">
            <Text variant="label">{p.description}</Text>
            <Text variant="caption">
              {formatFixtureDate(p.displayDate)} · {p.paymentMethodLabel}
            </Text>
            <Text variant="caption">{`Ref ${p.reference}`}</Text>
          </View>
          <View className="items-end gap-1.5">
            <Text variant="label">{formatInr(p.amount)}</Text>
            <Badge label={p.displayStatus} tone="neutral" />
          </View>
        </Card>
      ))}
    </DemoListScreen>
  );
}
