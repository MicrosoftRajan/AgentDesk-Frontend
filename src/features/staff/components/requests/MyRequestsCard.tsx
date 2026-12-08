import { router } from "expo-router";
import { View } from "react-native";

import { Button, Card, Text } from "@/shared/components/ui";

import { useActor, useStaffDemoState } from "../../hooks/useStaffDemo";
import { myRequestCounts } from "../../lib/requests";
import { staffPaths } from "../../paths";

/** Receptionist dashboard card (plan 36c). Shown only in demo mode; renders nothing otherwise, so the
 * real dashboard is unchanged. Counts are this receptionist's own sample requests. */
export function MyRequestsCard() {
  // Literal guard (not an imported flag) so production builds drop the card and its text entirely.
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1")) return null;
  return <MyRequestsCardBody />;
}

function MyRequestsCardBody() {
  const state = useStaffDemoState();
  const actor = useActor("receptionist");
  if (!state || !actor) return null;
  const counts = myRequestCounts(state, actor.userId);
  const cells = [
    { label: "Pending", value: counts.pending },
    { label: "Approved", value: counts.approved },
    { label: "Rejected", value: counts.rejected },
  ];
  return (
    <Card tone="outline" padding="lg" className="gap-4" accessibilityLabel="My requests, sample data">
      <View className="gap-0.5">
        <Text variant="label" accessibilityRole="header">
          My requests (Sample)
        </Text>
        <Text variant="caption">Sample data · decisions change only sample visits</Text>
      </View>
      <View className="flex-row gap-3">
        {cells.map((c) => (
          <View key={c.label} className="min-w-0 flex-1 gap-0.5 rounded-md bg-surface-secondary p-3">
            <Text variant="h4">{String(c.value)}</Text>
            <Text variant="caption" numberOfLines={1}>
              {c.label}
            </Text>
          </View>
        ))}
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Button title="View requests" variant="secondary" size="sm" onPress={() => router.push(staffPaths.requests("all"))} />
        <Button title="New request" variant="text" size="sm" onPress={() => router.push(staffPaths.newRequest())} />
      </View>
    </Card>
  );
}
