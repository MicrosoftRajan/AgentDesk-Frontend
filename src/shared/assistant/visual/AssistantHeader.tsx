import { View } from "react-native";

import { Badge, Icon, IconButton, Text } from "@/shared/components/ui";

/* Plan 71: the assistant's top row. The user asked (2026-12-14) to drop the named bar ("AgentDesk AI",
"Assistant", "Available"): the centred logo and greeting already say what this is. What stays, with
no bar behind it: the demo badge (sample data must stay labelled, AGENTS.md) and Close for staff (on
iOS the only way out of the full-screen layer). The New conversation button was removed too, at the
user's request (2026-12-14). */

export function AssistantHeader({
  badge,
  onClose,
}: {
  badge: string | null;
  /** Staff only: the full-screen layer's Close. */
  onClose?: () => void;
}) {
  // Nothing to show (the live patient assistant): no empty row above the conversation.
  if (!badge && !onClose) return null;
  return (
    <View className="min-h-9 flex-row items-center gap-2">
      {badge ? (
        <View className="shrink-0 flex-row">
          <Badge label={badge} tone="info" />
        </View>
      ) : null}
      <View className="ml-auto shrink-0 flex-row items-center gap-1">
        {onClose ? (
          <IconButton accessibilityLabel="Close AgentDesk AI" variant="ghost" size="sm" icon={<Icon name="close" tone="secondary" />} onPress={onClose} />
        ) : null}
      </View>
    </View>
  );
}

/** The safety line above the composer (the mount's banner): nothing changes until a person confirms. */
export function AssistantNotice({ text }: { text: string }) {
  return (
    <View className="flex-row items-start gap-2 px-1" accessibilityRole="summary">
      <Icon name="info" size="sm" tone="info" />
      <Text variant="caption" className="flex-1">
        {text}
      </Text>
    </View>
  );
}
