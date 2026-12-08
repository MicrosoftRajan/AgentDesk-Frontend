import { View } from "react-native";

import { Avatar, Button, IconButton, Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import type { DoctorView } from "@/features/patients/api/types";

export type DoctorActionBarProps = {
  doctor: DoctorView;
  onViewProfile: () => void;
  onBook: () => void;
  onClear: () => void;
  /** "docked": pinned under the list on phones. "inline": above the grid on wider screens. */
  placement: "docked" | "inline";
};

/** What to do with the selected doctor (plan 54): the same View Profile and Book the cards had. */
export function DoctorActionBar({ doctor, onViewProfile, onBook, onClear, placement }: DoctorActionBarProps) {
  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel={`Actions for ${doctor.fullName}`}
      className={cn(
        "flex-row items-center gap-3 bg-surface px-4 py-3",
        placement === "docked" ? "border-t border-border" : "rounded-lg border border-border shadow-card native:corner-squircle",
      )}
    >
      <Avatar name={doctor.fullName} src={doctor.avatarUrl ?? undefined} size="sm" />
      <View className="min-w-0 flex-1">
        <Text variant="label" className="font-inter-semibold" numberOfLines={1}>
          {doctor.fullName}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {doctor.specialization}
        </Text>
      </View>
      <Button
        title="View Profile"
        variant="outline"
        size="sm"
        accessibilityLabel={`View profile of ${doctor.fullName}`}
        onPress={onViewProfile}
      />
      <Button title="Book" size="sm" accessibilityLabel={`Book an appointment with ${doctor.fullName}`} onPress={onBook} />
      {placement === "inline" ? (
        <IconButton variant="ghost" size="sm" accessibilityLabel="Clear selection" icon={<Icon name="close" size="sm" tone="secondary" />} onPress={onClear} />
      ) : null}
    </View>
  );
}
