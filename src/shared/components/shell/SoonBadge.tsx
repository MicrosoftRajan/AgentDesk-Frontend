import { View } from "react-native";

import { Text } from "@/shared/components/ui";

/** Marks a destination whose feature has no backend yet. */
export function SoonBadge() {
  return (
    <View className="h-5 justify-center rounded-full bg-surface-secondary px-2">
      <Text variant="caption" tone="secondary" className="font-inter-medium">
        Soon
      </Text>
    </View>
  );
}
