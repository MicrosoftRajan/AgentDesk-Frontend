import type { ReactNode } from "react";
import { View } from "react-native";

import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import { Icon } from "./Icon";
import { Text } from "./Text";

export type EmptyStateProps = {
  icon?: IconName;
  title: string;
  description?: string;
  /** Usually one Button that fixes the emptiness ("Book a visit"). */
  action?: ReactNode;
  className?: string;
};

/** Shown when a loaded list has nothing in it. Never during loading — use Skeleton then. */
export function EmptyState({ icon = "inbox", title, description, action, className }: EmptyStateProps) {
  return (
    <View className={cn("items-center gap-4 px-6 py-12", className)}>
      <View className="size-14 items-center justify-center rounded-full bg-surface-secondary">
        <Icon name={icon} size="lg" tone="secondary" />
      </View>
      <View className="max-w-[320px] items-center gap-1.5">
        <Text variant="h4" className="text-center">
          {title}
        </Text>
        {description ? (
          <Text variant="body-sm" tone="secondary" className="text-center">
            {description}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}
