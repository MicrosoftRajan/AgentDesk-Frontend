import { Pressable, View } from "react-native";

import { Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatVisit } from "../../../patients/lib/clinic-time";
import type { EligibleVisit } from "../../lib/requests";

/** Sample visits a request can be sent for (plan 36c). Only eligible visits are offered. */
export function VisitPicker({ items, today, onPick }: { items: readonly EligibleVisit[]; today: string; onPick: (visitId: string) => void }) {
  return (
    <View accessibilityRole="list">
      {items.map((item, i) => (
        <Pressable
          key={item.visit.id}
          accessibilityRole="button"
          accessibilityLabel={`${item.patientName}, ${item.doctorName}, ${formatVisit(item.visit.date, item.visit.startTime, today)}. Choose this visit`}
          onPress={() => onPick(item.visit.id)}
          className={cn(
            "flex-row items-center gap-3 px-5 py-3 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary",
            i > 0 && "border-t border-border",
          )}
        >
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
              {item.patientName}
            </Text>
            <Text variant="caption" numberOfLines={1}>
              {formatVisit(item.visit.date, item.visit.startTime, today)} · {item.doctorName} · {item.specialization}
            </Text>
          </View>
          <Icon name="chevron-right" size="sm" tone="tertiary" />
        </Pressable>
      ))}
    </View>
  );
}
