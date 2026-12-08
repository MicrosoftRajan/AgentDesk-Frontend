import { View } from "react-native";

import { Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

/* A "Now" or "Proposed" time box. Moved unchanged out of ApprovalDetailScreen (plan 55c), so the real
visit change screens can use it without importing the demo approval screen. */
export function TimeBox({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View className={cn("min-w-40 gap-0.5 rounded-md border p-3", accent ? "border-accent bg-accent-soft" : "border-border")}>
      <Text variant="caption" tone="secondary">
        {label}
      </Text>
      <Text variant="body-sm" className="font-inter-medium">
        {value}
      </Text>
    </View>
  );
}
