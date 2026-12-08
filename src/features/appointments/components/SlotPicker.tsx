import { View } from "react-native";

import { Chip, EmptyState, Skeleton, Text } from "@/shared/components/ui";

import { SectionError } from "@/features/patients/components/dashboard/SectionError";
import type { Remote } from "@/shared/hooks/useRemoteData";
import { formatTime } from "@/features/patients/lib/clinic-time";

import type { Availability, Slot } from "../api/appointments";
import { groupSlots, toStartTime } from "../lib/booking";

export type SlotPickerProps = {
  availability: Remote<Availability>;
  selected: string | null;
  onPick: (slot: Slot) => void;
};

/** Free times for one day, exactly as the server returns them (it already hides past and near slots). */
export function SlotPicker({ availability, selected, onPick }: SlotPickerProps) {
  if (availability.status === "loading") {
    return (
      <View accessible accessibilityLabel="Loading free times" className="flex-row flex-wrap gap-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-22 rounded-full" />
        ))}
      </View>
    );
  }
  if (availability.status === "error") return <SectionError error={availability.error} onRetry={availability.reload} />;

  const groups = groupSlots(availability.data.slots);
  if (groups.length === 0) {
    return (
      <View className="rounded-xl border border-border native:corner-squircle">
        <EmptyState icon="calendar" title="No free times on this day" description="Try another date." />
      </View>
    );
  }

  return (
    <View className="gap-5">
      {groups.map((group) => (
        <View key={group.label} className="gap-2">
          <Text variant="label" tone="secondary">
            {group.label}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {group.slots.map((slot) => {
              const start = toStartTime(slot.startTime);
              return (
                <Chip
                  key={start}
                  label={formatTime(start)}
                  size="sm"
                  selected={selected === start}
                  accessibilityLabel={`${formatTime(start)} to ${formatTime(slot.endTime)}`}
                  onPress={() => onPick(slot)}
                />
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}
