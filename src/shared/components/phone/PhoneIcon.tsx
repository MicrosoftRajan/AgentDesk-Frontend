import { sizes as tokenSizes } from "@agentdesk/design-tokens";
import { View } from "react-native";

import { Icon, type IconProps } from "@/shared/components/ui";

/**
 * Plan 69: an icon in an exact square of its token size. A font glyph's own box is taller than the
 * glyph, which pushes it off the centre line of the text beside it; the square keeps them aligned.
 */
export function PhoneIcon(props: IconProps) {
  const px = tokenSizes.icon[props.size ?? "md"];
  return (
    <View className="items-center justify-center overflow-visible" style={{ width: px, height: px }}>
      <Icon {...props} />
    </View>
  );
}
