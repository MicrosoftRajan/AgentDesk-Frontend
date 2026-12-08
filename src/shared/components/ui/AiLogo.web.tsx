import { type DotLottie, DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react";
import { useCallback, useMemo } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { sizes as tokenSizes } from "@agentdesk/design-tokens";

import { AI_LOGO_STILL_FRAME, aiLogoA11y, aiLogoSources, type AiLogoProps } from "./ai-logo-shared";

export type { AiLogoProps } from "./ai-logo-shared";

/* The player's engine is served from our own `public/` folder, not the default public CDN. The
file name carries the @lottiefiles/dotlottie-web version: copy the new file when that package
is upgraded (plan 47). */
setWasmUrl("/lottie/dotlottie-player-0.44.0.wasm");

/* Plan 47, web: the same animated AI mark as AiLogo.tsx, through dotLottie (what
lottie-react-native itself uses on web), so Reduce Motion can hold one still frame. */
export function AiLogo({ size = "md", variant = "default", loop = true, accessibilityLabel }: AiLogoProps) {
  const reduceMotion = useReducedMotion();
  const px = tokenSizes.icon[size];
  const data = useMemo(() => JSON.stringify(aiLogoSources[variant]), [variant]);

  const holdStill = useCallback(
    (player: DotLottie | null) => {
      if (!player || !reduceMotion) return;
      const still = () => player.setFrame(AI_LOGO_STILL_FRAME);
      if (player.isLoaded) still();
      else player.addEventListener("load", still);
    },
    [reduceMotion],
  );

  return (
    <View {...aiLogoA11y(accessibilityLabel)} style={{ width: px, height: px }}>
      <DotLottieReact
        key={`${variant}-${reduceMotion ? "still" : "play"}`}
        data={data}
        autoplay={!reduceMotion}
        loop={loop}
        dotLottieRefCallback={holdStill}
        style={{ width: px, height: px }}
      />
    </View>
  );
}
