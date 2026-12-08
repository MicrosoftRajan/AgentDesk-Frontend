import { Pressable, View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import type { HistoryAction } from "../../demo/types";
import { formatInstant, type HistoryView } from "../../lib/approvals";

/* Decision history (plan 36b). With `onOpen`, each entry links to its request (the Approvals
History tab). Without it, the list is one request's own timeline. */

const ICONS: Record<HistoryAction, { icon: IconName; tone: "secondary" | "success" | "danger" | "tertiary" }> = {
  submitted: { icon: "send", tone: "secondary" },
  approved: { icon: "check-circle", tone: "success" },
  rejected: { icon: "close", tone: "danger" },
  expired: { icon: "clock", tone: "tertiary" },
};

export type HistoryItem = { entry: HistoryView; title?: string };

export function HistoryList({ items, today, onOpen }: { items: readonly HistoryItem[]; today: string; onOpen?: (requestId: string) => void }) {
  return (
    <View accessibilityRole="list">
      {items.map(({ entry, title }, i) => {
        const { icon, tone } = ICONS[entry.action];
        const body = (
          <View className="flex-row items-center gap-3 px-5 py-3">
            <View className="size-8 items-center justify-center rounded-full bg-surface-secondary">
              <Icon name={icon} size="sm" tone={tone} />
            </View>
            <View className="min-w-0 flex-1">
              {title ? (
                <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                  {title}
                </Text>
              ) : null}
              <Text variant={title ? "caption" : "body-sm"} tone={title ? "secondary" : "default"} numberOfLines={1}>
                {entry.label}
              </Text>
            </View>
            <Text variant="caption" tone="secondary" numberOfLines={1}>
              {formatInstant(entry.at, today)}
            </Text>
            {onOpen ? <Icon name="chevron-right" size="sm" tone="tertiary" /> : null}
          </View>
        );
        const className = cn(i > 0 && "border-t border-border");
        return onOpen ? (
          <Pressable
            key={entry.id}
            accessibilityRole="button"
            accessibilityLabel={`${title ? `${title}. ` : ""}${entry.label}. Open request`}
            onPress={() => onOpen(entry.requestId)}
            className={cn(className, "web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary")}
          >
            {body}
          </Pressable>
        ) : (
          <View key={entry.id} className={className}>
            {body}
          </View>
        );
      })}
    </View>
  );
}
