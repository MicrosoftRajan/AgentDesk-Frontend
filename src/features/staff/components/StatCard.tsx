import { Pressable, View } from "react-native";

import { Card, Icon, Skeleton, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";

export type StatValue =
  | { status: "loading" }
  | { status: "ready"; value: number }
  /** Loaded, but the number cannot be known exactly (e.g. more rows than we page through). */
  | { status: "unknown"; reason: string }
  | { status: "error"; onRetry: () => void };

/** One headline number. Every value comes from the server; nothing is shown while it loads or fails. */
export function StatCard({ label, icon, hint, stat }: { label: string; icon: IconName; hint?: string; stat: StatValue }) {
  return (
    <Card tone="outline" padding="lg" className="min-w-0 flex-1 gap-3">
      <View className="flex-row items-center gap-2">
        <View className="size-8 items-center justify-center rounded-md bg-accent-soft">
          <Icon name={icon} size="sm" tone="accent" />
        </View>
        <Text variant="body-sm" tone="secondary" numberOfLines={2 /* plan 72 F2: phones only; the website keeps 1 */} className="min-w-0 flex-1">
          {label}
        </Text>
      </View>
      {stat.status === "loading" ? (
        <Skeleton className="h-9 w-16" />
      ) : stat.status === "ready" ? (
        <Text variant="h2" accessibilityLabel={`${label}: ${stat.value}`}>
          {stat.value.toLocaleString("en-IN")}
        </Text>
      ) : stat.status === "unknown" ? (
        <View className="gap-1">
          <Text variant="h2" tone="tertiary" accessibilityLabel={`${label}: not available`}>
            —
          </Text>
          <Text variant="caption">{stat.reason}</Text>
        </View>
      ) : (
        <View className="gap-1">
          <Text variant="h2" tone="tertiary" accessibilityLabel={`${label}: couldn't load`}>
            —
          </Text>
          <Pressable accessibilityRole="button" onPress={stat.onRetry} hitSlop={6} className="self-start">
            <Text variant="caption" tone="accent" className="font-inter-medium">
              Couldn't load · Try again
            </Text>
          </Pressable>
        </View>
      )}
      {hint && stat.status === "ready" ? <Text variant="caption">{hint}</Text> : null}
    </Card>
  );
}
