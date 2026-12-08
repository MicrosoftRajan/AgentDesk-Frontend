import { View } from "react-native";

import { Button, Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

export type BookingCTAProps = {
  onBook: () => void;
  onFindDoctor: () => void;
  compact: boolean;
};

/** The one primary action on Overview. Quiet surface, blue button, no decoration. */
export function BookingCTA({ onBook, onFindDoctor, compact }: BookingCTAProps) {
  return (
    <View className={cn("gap-5 rounded-2xl bg-canvas-subtle native:corner-squircle", compact ? "p-5" : "p-8")}>
      <View className="max-w-[520px] gap-2">
        <Text variant={compact ? "h4" : "h3"} accessibilityRole="header">
          Your health deserves attention.
        </Text>
        <Text variant="body" tone="secondary">
          Find the right doctor and schedule your next appointment with ease.
        </Text>
      </View>
      <View className={cn("gap-3", compact ? "" : "flex-row")}>
        <Button
          title="Book an Appointment"
          icon={<Icon name="calendar-plus" tone="onAccent" />}
          onPress={onBook}
          className={compact ? "w-full" : undefined}
        />
        <Button
          title="Find a Doctor"
          variant="outline"
          onPress={onFindDoctor}
          className={compact ? "w-full" : undefined}
        />
      </View>
    </View>
  );
}
