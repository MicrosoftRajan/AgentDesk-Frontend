import { Pressable, View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import { SoonBadge } from "@/shared/components/shell/SoonBadge";
import { Section, SectionHeader } from "./SectionHeader";

export type QuickAction = {
  key: string;
  title: string;
  description: string;
  icon: IconName;
  soon?: boolean;
  onPress: () => void;
};

/** Equal tiles in rows of `columns`. Quiet: hairline border, one tinted icon, no shadows. */
export function QuickActionGrid({ actions, columns }: { actions: QuickAction[]; columns: 2 | 3 }) {
  const rows: QuickAction[][] = [];
  for (let i = 0; i < actions.length; i += columns) rows.push(actions.slice(i, i + columns));

  return (
    <Section>
      <SectionHeader title="Quick Access" />
      <View className="gap-3">
        {rows.map((row, r) => (
          <View key={r} className="flex-row gap-3">
            {row.map((action) => (
              <Tile key={action.key} action={action} />
            ))}
            {/* Keep the last row's tiles the same width as the others. */}
            {Array.from({ length: columns - row.length }, (_, i) => (
              <View key={`spacer-${i}`} className="flex-1" />
            ))}
          </View>
        ))}
      </View>
    </Section>
  );
}

function Tile({ action }: { action: QuickAction }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.soon ? `${action.title} (coming soon)` : action.title}
      accessibilityHint={action.description}
      onPress={action.onPress}
      className={cn(
        "min-h-32 flex-1 justify-between gap-3 rounded-lg border border-border bg-surface p-4 native:corner-squircle",
        "web:transition-colors web:hover:bg-canvas-subtle active:bg-canvas-subtle web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
      )}
    >
      <View className="flex-row items-start justify-between">
        <View
          className={cn(
            "size-10 items-center justify-center rounded-md native:corner-squircle",
            action.soon ? "bg-surface-secondary" : "bg-accent-soft",
          )}
        >
          <Icon name={action.icon} tone={action.soon ? "secondary" : "accent"} />
        </View>
        {action.soon ? <SoonBadge /> : null}
      </View>
      <View className="gap-0.5">
        <Text variant="label" className="font-inter-semibold" numberOfLines={1}>
          {action.title}
        </Text>
        <Text variant="caption" numberOfLines={2}>
          {action.description}
        </Text>
      </View>
    </Pressable>
  );
}
