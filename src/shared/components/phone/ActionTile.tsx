import { View } from "react-native";

import type { IconName } from "@/shared/icons/paths";

import { PhoneCard } from "./PhoneCard";
import { PhoneIcon } from "./PhoneIcon";
import { PhoneText } from "./PhoneText";

export type ActionTileProps = {
  label: string;
  icon: IconName;
  onPress: () => void;
};

/** Plan 69: a shortcut tile (icon in a soft accent circle, one-line label). Four share a row, all the same height. */
export function ActionTile({ label, icon, onPress }: ActionTileProps) {
  return (
    <View className="flex-1">
      <PhoneCard onPress={onPress} accessibilityLabel={label} className="h-24 items-center justify-center gap-2 px-1">
        <View className="size-10 items-center justify-center rounded-full bg-accent-soft">
          <PhoneIcon name={icon} tone="accent" />
        </View>
        <PhoneText
          variant="caption"
          tone="default"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          className="w-full text-center font-inter-medium"
        >
          {label}
        </PhoneText>
      </PhoneCard>
    </View>
  );
}
