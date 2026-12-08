import type { ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import { Text } from "@/shared/components/ui";

export function Section({
  title,
  description,
  onLayout,
  children,
}: {
  title: string;
  description?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  return (
    <View onLayout={onLayout} className="gap-4 pt-6">
      <View className="gap-1">
        <Text variant="h3" accessibilityRole="header">
          {title}
        </Text>
        {description ? <Text variant="body-sm" tone="secondary">{description}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text variant="label" tone="secondary" className="uppercase">
        {title}
      </Text>
      {children}
    </View>
  );
}
