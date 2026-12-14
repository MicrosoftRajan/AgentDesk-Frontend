import LottieView from "lottie-react-native";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { sizes as tokenSizes } from "@agentdesk/design-tokens";

import eye from "@/assets/lottie/eye.json";

import { aiLogoA11y } from "./ai-logo-shared";

const px = tokenSizes.icon.md;

/* Plan 67: the "password shown" eye. Blinks once and rests open; Reduce Motion shows the open eye
(frame 0). Decorative: the button around it has the label. Web uses EyeAnimation.web.tsx. */
export function EyeAnimation() {
  const reduceMotion = useReducedMotion();
  return (
    <View {...aiLogoA11y()} style={{ width: px, height: px }}>
      <LottieView
        source={eye}
        autoPlay={!reduceMotion}
        loop={false}
        progress={reduceMotion ? 0 : undefined}
        resizeMode="contain"
        style={{ width: px, height: px }}
      />
    </View>
  );
}
