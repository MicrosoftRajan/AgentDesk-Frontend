import { View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";

import type { RequestKind } from "../../demo/types";
import { KIND_LABELS } from "../../lib/approvals";

const ICONS: Record<RequestKind, IconName> = { cancel: "calendar-remove", reschedule: "calendar-sync", book: "calendar-plus" };

/** What the request asks for: a cancellation, a new time (plan 36b) or a new booking (plan 36d). */
export function RequestKindBadge({ kind }: { kind: RequestKind }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Icon name={ICONS[kind]} size="sm" tone="secondary" />
      <Text variant="body-sm" numberOfLines={1}>
        {KIND_LABELS[kind]}
      </Text>
    </View>
  );
}
