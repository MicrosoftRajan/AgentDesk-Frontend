import { View } from "react-native";

import { Text } from "@/shared/components/ui";

export type WelcomeSectionProps = {
  greeting: string;
  firstName: string;
  /** Long clinic date, e.g. "Tuesday, 2 December". */
  dateLabel: string;
  compact: boolean;
};

/** Personal greeting from the signed-in patient's own name. The avatar lives in the header. */
export function WelcomeSection({ greeting, firstName, dateLabel, compact }: WelcomeSectionProps) {
  return (
    <View className="gap-1">
      <Text variant="label" tone="secondary">
        {dateLabel}
      </Text>
      <Text variant={compact ? "h3" : "h2"} accessibilityRole="header">
        {`${greeting}, ${firstName}`}
      </Text>
      <Text variant="body" tone="secondary">
        Your healthcare journey, made simpler.
      </Text>
    </View>
  );
}
