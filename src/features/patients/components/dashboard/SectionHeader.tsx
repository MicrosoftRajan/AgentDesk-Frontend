import type { ReactNode } from "react";
import { View } from "react-native";

import { Button, Text } from "@/shared/components/ui";

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View className="flex-row items-end justify-between gap-3">
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="h4" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
      </View>
      {action ? <Button title={action.label} variant="text" size="sm" onPress={action.onPress} /> : null}
    </View>
  );
}

export function Section({ children }: { children: ReactNode }) {
  return <View className="gap-4">{children}</View>;
}
