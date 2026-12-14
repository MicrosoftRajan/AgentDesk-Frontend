import type { sizes } from "@agentdesk/design-tokens";

import aiLogo from "@/assets/lottie/ai-logo.json";
import aiLogoOnAccent from "@/assets/lottie/ai-logo-on-accent.json";

export type AiLogoProps = {
  /** The same size keys as `Icon`. */
  size?: keyof typeof sizes.icon;
  /** `onAccent`: white stars for accent-filled buttons and badges. */
  variant?: "default" | "onAccent";
  loop?: boolean;
  accessibilityLabel?: string;
};

export const aiLogoSources = { default: aiLogo, onAccent: aiLogoOnAccent } as const;

/* The animation scales the stars up from nothing and back to nothing (35 frames). Frame 15 is the
middle, with the stars at their resting size: the still frame for Reduce Motion. */
export const AI_LOGO_STILL_FRAME = 15;
export const AI_LOGO_STILL_PROGRESS = AI_LOGO_STILL_FRAME / 35;

/* Hidden from screen readers unless labelled, like `Icon`: it is almost always next to text. */
export function aiLogoA11y(accessibilityLabel?: string) {
  return accessibilityLabel
    ? ({ accessible: true, accessibilityRole: "image" as const, accessibilityLabel })
    : ({
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants" as const,
        "aria-hidden": true,
      });
}

/* Web only. The player's engine is served from our own `public/` folder, not the default public CDN. The
file name carries the @lottiefiles/dotlottie-web version: copy the new file when that package
is upgraded (plan 47). */
export const DOTLOTTIE_WASM_URL = "/lottie/dotlottie-player-0.44.0.wasm";
