import LottieView from "lottie-react-native";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { sizes as tokenSizes } from "@agentdesk/design-tokens";

import { AI_LOGO_STILL_PROGRESS, aiLogoA11y, aiLogoSources, type AiLogoProps } from "./ai-logo-shared";

export type { AiLogoProps } from "./ai-logo-shared";

/* Plan 47: the animated AI mark (three gradient stars), in place of the old static `sparkle`
icon. It takes the size of the icon it replaces. Reduce Motion shows one still frame. Web uses
AiLogo.web.tsx. */
export function AiLogo({ size = "md", variant = "default", loop = true, accessibilityLabel }: AiLogoProps) {
  const reduceMotion = useReducedMotion();
  const px = tokenSizes.icon[size];

  return (
    <View {...aiLogoA11y(accessibilityLabel)} style={{ width: px, height: px }}>
      <LottieView
        source={aiLogoSources[variant]}
        autoPlay={!reduceMotion}
        loop={loop}
        progress={reduceMotion ? AI_LOGO_STILL_PROGRESS : undefined}
        resizeMode="contain"
        style={{ width: px, height: px }}
      />
    </View>
  );
}
