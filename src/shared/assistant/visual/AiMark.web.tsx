import { type DotLottie, DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react";
import { useCallback, useMemo } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { AI_LOGO_STILL_FRAME, aiLogoA11y, aiLogoSources, DOTLOTTIE_WASM_URL } from "@/shared/components/ui/ai-logo-shared";

setWasmUrl(DOTLOTTIE_WASM_URL);

const DRAW_IN: [number, number] = [0, AI_LOGO_STILL_FRAME];

/* Plan 71, web: the same mark as AiMark.tsx through dotLottie (the player AiLogo.web uses). It plays
the draw-in segment once and stops on the resting frame; Reduce Motion holds that frame at once. */
export function AiMark({ px }: { px: number }) {
  const reduceMotion = useReducedMotion();
  const data = useMemo(() => JSON.stringify(aiLogoSources.onAccent), []);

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
    <View {...aiLogoA11y()} style={{ width: px, height: px }}>
      <DotLottieReact
        key={reduceMotion ? "still" : "play"}
        data={data}
        autoplay={!reduceMotion}
        loop={false}
        segment={DRAW_IN}
        dotLottieRefCallback={holdStill}
        style={{ width: px, height: px }}
      />
    </View>
  );
}
