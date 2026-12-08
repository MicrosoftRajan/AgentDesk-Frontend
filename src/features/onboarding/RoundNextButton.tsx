import { Pressable } from "react-native";

import { Icon } from "@/shared/components/ui";

/** The round black »› button that moves to the next onboarding page. 64 pt, above the 44 pt minimum. */
export function RoundNextButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Next"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className="size-16 items-center justify-center rounded-full bg-onboard-ink active:scale-95 active:opacity-90"
    >
      <Icon name="chevron-double-right" size="lg" tone="glass" />
    </Pressable>
  );
}
