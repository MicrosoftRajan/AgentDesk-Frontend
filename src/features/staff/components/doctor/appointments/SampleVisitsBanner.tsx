import { View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";

/** Shown wherever the Doctor workspace shows sample visits (plan 38c). Renders nothing unless demo mode is on. */
export function SampleVisitsBanner() {
  // Literal guard (not an imported flag) so production builds drop this text entirely.
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1")) return null;
  return (
    <View
      accessible
      accessibilityRole="summary"
      accessibilityLabel="Sample visits. Changes here affect only sample data, never real appointments."
      testID="sample-visits-banner"
      className="flex-row gap-3 rounded-lg border border-border bg-surface-secondary p-4 native:corner-squircle"
    >
      <Icon name="info" tone="info" />
      <View className="flex-1 gap-0.5">
        <Text variant="label">Sample visits</Text>
        <Text variant="body-sm" tone="secondary">
          Cancel and Reschedule here change only sample visits, never real appointments. Nothing is sent to the server, and
          everything resets when the app reloads.
        </Text>
      </View>
    </View>
  );
}
