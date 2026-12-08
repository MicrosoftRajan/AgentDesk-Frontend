import { ambient, duration, easing } from "@agentdesk/design-tokens";

/** Durations in ms, from tokens.json. Reanimated and framer-motion cannot read CSS variables. */
export const motion = {
  fast: duration.fast, // press and toggle feedback
  normal: duration.normal, // hover, element enter and exit
  slow: duration.slow, // modals, sheets, screens
  splash: duration.splash, // the launch reveal only
  ambientBreathe: ambient.breathe, // one full fade cycle of the motion watermark
  ambientSweep: ambient.sweep, // gap between light sweeps, including the sweep
} as const;

/** Cubic-bezier control points for Reanimated `Easing.bezier(...)` and framer-motion `ease`. */
export const curves = {
  standard: easing.standard as [number, number, number, number],
  emphasized: easing.emphasized as [number, number, number, number],
} as const;

/** One shared spring: settles quickly with no visible bounce. */
export const spring = {
  damping: 26,
  stiffness: 260,
  mass: 1,
} as const;
