import { DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { sizes as tokenSizes } from "@agentdesk/design-tokens";

import eye from "@/assets/lottie/eye.json";

import { aiLogoA11y, DOTLOTTIE_WASM_URL } from "./ai-logo-shared";
import { Icon } from "./Icon";

setWasmUrl(DOTLOTTIE_WASM_URL);

const data = JSON.stringify(eye);
const px = tokenSizes.icon.md;

/* Plan 67, web: the same eye as EyeAnimation.tsx. Reduce Motion shows the still eye icon. */
export function EyeAnimation() {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return <Icon name="eye" tone="glassMuted" />;
  return (
    <View {...aiLogoA11y()} style={{ width: px, height: px }}>
      <DotLottieReact data={data} autoplay loop={false} style={{ width: px, height: px }} />
    </View>
  );
}
