import LottieView from "lottie-react-native";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { AI_LOGO_STILL_FRAME, AI_LOGO_STILL_PROGRESS, aiLogoA11y, aiLogoSources } from "@/shared/components/ui/ai-logo-shared";

/* Plan 71: the AI mark (plan 47's white-star Lottie, artwork unchanged) at any pixel size, for the
assistant's hero logo and message avatars. Unlike AiLogo (the icon-sized mark in the frozen ui/
library, which loops), it draws in once, frames 0 → 15, and then holds the resting frame: the stars
never shrink to nothing at large sizes, and a held frame costs nothing. Reduce Motion: the resting
frame at once. Web uses AiMark.web.tsx. */
export function AiMark({ px }: { px: number }) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<LottieView>(null);

  useEffect(() => {
    if (!reduceMotion) ref.current?.play(0, AI_LOGO_STILL_FRAME);
  }, [reduceMotion]);

  return (
    <View {...aiLogoA11y()} style={{ width: px, height: px }}>
      <LottieView
        ref={ref}
        source={aiLogoSources.onAccent}
        autoPlay={false}
        loop={false}
        progress={reduceMotion ? AI_LOGO_STILL_PROGRESS : undefined}
        resizeMode="contain"
        style={{ width: px, height: px }}
      />
    </View>
  );
}
