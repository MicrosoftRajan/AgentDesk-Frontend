import { View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";

/** Shown on every Approval Center screen (plan 36b). Renders nothing unless demo mode is on. */
export function SampleApprovalsBanner() {
  // Literal guard (not an imported flag) so production builds drop this text entirely.
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1")) return null;
  return (
    <View
      accessible
      accessibilityRole="summary"
      accessibilityLabel="Sample approval requests. Decisions change only sample visits, never real appointments."
      testID="sample-approvals-banner"
      className="flex-row gap-3 rounded-lg border border-border bg-surface-secondary p-4 native:corner-squircle"
    >
      <Icon name="info" tone="info" />
      <View className="flex-1 gap-0.5">
        <Text variant="label">Sample approval requests</Text>
        <Text variant="body-sm" tone="secondary">
          Decisions here change only sample visits, never real appointments. The approvals backend isn&apos;t built yet. Everything
          resets when the app reloads.
        </Text>
      </View>
    </View>
  );
}
