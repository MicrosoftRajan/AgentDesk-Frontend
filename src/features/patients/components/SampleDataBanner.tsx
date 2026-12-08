import { View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";

/** Plain notice on every screen that shows demo fixtures (plan 31). `strong` is for payments. */
export function SampleDataBanner({ strong = false }: { strong?: boolean }) {
  const title = strong ? "DEMO DATA — NOT REAL TRANSACTIONS" : "Sample data for demonstration";
  const body = strong
    ? "These entries are fictional. No payment was made, requested, or recorded."
    : "These are not your records. Nothing here came from the clinic.";
  return (
    <View
      accessible
      accessibilityRole="summary"
      accessibilityLabel={`${title}. ${body}`}
      testID="sample-data-banner"
      className={
        strong
          ? "flex-row gap-3 rounded-lg border border-info bg-info-soft p-4 native:corner-squircle"
          : "flex-row gap-3 rounded-lg border border-border bg-surface-secondary p-4 native:corner-squircle"
      }
    >
      <Icon name="info" tone="info" />
      <View className="flex-1 gap-0.5">
        <Text variant="label" className={strong ? "tracking-wide" : undefined}>
          {title}
        </Text>
        <Text variant="body-sm" tone="secondary">
          {body}
        </Text>
      </View>
    </View>
  );
}

/** Plan 33: on Find Doctors, the doctor page, My Visits and visit details. Renders nothing unless demo
 * mode is on, so those screens need no demo branch of their own. */
export function DemoClinicBanner() {
  // Literal guard (not an imported flag) so production builds drop this text entirely.
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1")) return null;
  return (
    <View
      accessible
      accessibilityRole="summary"
      accessibilityLabel="Sample doctors and visits. Bookings here are not real."
      testID="demo-clinic-banner"
      className="flex-row gap-3 rounded-lg border border-border bg-surface-secondary p-4 native:corner-squircle"
    >
      <Icon name="info" tone="info" />
      <View className="flex-1 gap-0.5">
        <Text variant="label">Sample doctors and visits</Text>
        <Text variant="body-sm" tone="secondary">
          Bookings here are not real and are not sent to the clinic. They reset when the app reloads.
        </Text>
      </View>
    </View>
  );
}
