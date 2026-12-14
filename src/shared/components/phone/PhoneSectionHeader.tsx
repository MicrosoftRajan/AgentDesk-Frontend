import { Pressable, View } from "react-native";

import { PhoneText } from "./PhoneText";

/** Plan 69: a phone section title with an optional "See all", both on one centre line. */
export function PhoneSectionHeader({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="h-11 flex-row items-center justify-between">
      <PhoneText variant="h4" accessibilityRole="header" numberOfLines={1} className="flex-1">
        {title}
      </PhoneText>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          hitSlop={8}
          className="h-11 justify-center pl-3 active:opacity-60"
        >
          <PhoneText variant="label" tone="accent" className="font-inter-semibold">
            {action.label}
          </PhoneText>
        </Pressable>
      ) : null}
    </View>
  );
}
