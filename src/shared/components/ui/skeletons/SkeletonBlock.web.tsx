import { motion as m } from "framer-motion";
import { View } from "react-native";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { curves, motion, useTheme } from "@/shared/theme";

import { BAND_RATIO, shimmerTiming } from "./shimmer";
import { blockClass, type SkeletonProps } from "./types";

const { sweep, pause } = shimmerTiming(motion);

// The band starts fully off the left edge and ends fully off the right edge of the block.
const FROM = "-100%";
const TO = `${100 / BAND_RATIO}%`;

/** Placeholder block shown while real data loads. A soft shimmer sweeps across; still under Reduce Motion. */
export function Skeleton({ className, width, height, radius, circle, style }: SkeletonProps) {
  const reduced = useReducedMotion();
  // A CSS variable on web, so the colour follows html[data-theme] with no re-render.
  const highlight = useThemeColor(useTheme().resolved === "dark" ? "border" : "surface");

  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[width !== undefined || height !== undefined ? { width, height } : null, style]}
      className={blockClass({ className, radius, circle, height })}
    >
      {reduced ? null : (
        <m.div
          aria-hidden
          // Transform-only, so the browser runs it on the compositor; no JS per frame.
          initial={{ x: FROM }}
          animate={{ x: [FROM, TO] }}
          transition={{
            duration: sweep / 1000,
            ease: curves.standard,
            repeat: Infinity,
            repeatDelay: pause / 1000,
          }}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: `${BAND_RATIO * 100}%`,
            pointerEvents: "none",
            backgroundImage: `linear-gradient(90deg, transparent, color-mix(in srgb, ${highlight} 90%, transparent), transparent)`,
          }}
        />
      )}
    </View>
  );
}
