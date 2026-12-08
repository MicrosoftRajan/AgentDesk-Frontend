import type { ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";

import { Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { BREAKPOINTS } from "../../patients/lib/layout";

export type PageHeaderProps = {
  title: string;
  description?: string;
  /** Contextual actions (usually one primary Button). Full width under the title on phones. */
  actions?: ReactNode;
  className?: string;
};

/** The heading for every staff screen (plan 35a): title, optional description, and actions. */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  const phone = useWindowDimensions().width < BREAKPOINTS.tablet;
  return (
    <View className={cn(phone ? "gap-4" : "flex-row items-end gap-6", className)}>
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="h3" accessibilityRole="header" numberOfLines={2}>
          {title}
        </Text>
        {description ? (
          <Text variant="body-sm" tone="secondary">
            {description}
          </Text>
        ) : null}
      </View>
      {actions ? <View className={phone ? "w-full" : "flex-row items-center gap-2"}>{actions}</View> : null}
    </View>
  );
}
