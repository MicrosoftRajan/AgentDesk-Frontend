/**
 * @agentdesk/design-tokens: the single source of AgentDesk's visual tokens.
 * Values live in tokens.json. CSS for Tailwind/NativeWind is generated from it (npm run tokens).
 */
import tokens from "./tokens.json";

export * from "./theme";
export { tokens };

export type ThemedColorToken = keyof typeof tokens.color.themed;
export type FixedColorToken = keyof typeof tokens.color.fixed;
export type ColorToken = ThemedColorToken | FixedColorToken;

export type FontFamilyToken = keyof typeof tokens.font.family;
export type FontWeight = keyof typeof tokens.font.weight;
export type FontSizeToken = keyof typeof tokens.fontSize;
export type TypographyToken = keyof typeof tokens.typography;
export type SpacingToken = keyof typeof tokens.spacing.scale;
export type RadiusToken = keyof typeof tokens.radius;
export type ShadowToken = keyof typeof tokens.shadow;
export type MotionDuration = keyof typeof tokens.motion.duration;

export const themedColorTokens = Object.keys(tokens.color.themed) as ThemedColorToken[];
export const fixedColorTokens = Object.keys(tokens.color.fixed) as FixedColorToken[];
export const colorTokens: ColorToken[] = [...themedColorTokens, ...fixedColorTokens];

/** Raw value of a color in a theme. Prefer classes (`bg-canvas`); use this only outside styling. */
export function colorValue(token: ColorToken, theme: "light" | "dark"): string {
  if (token in tokens.color.themed) return tokens.color.themed[token as ThemedColorToken][theme];
  return tokens.color.fixed[token as FixedColorToken];
}

/** Durations in ms: fast 120, normal 200, slow 300, splash 600. */
export const duration = tokens.motion.duration;
export const easing = tokens.motion.easing;
export const ambient = tokens.motion.ambient;

/** Component dimensions in px (button heights, input height, touch minimum, …). */
export const sizes = tokens.size;
export const radius = tokens.radius;
export const spacing = tokens.spacing.scale;
export const fontSize = tokens.fontSize;
export const typography = tokens.typography;
export const fontFamily = tokens.font.family;
export const fontWeight = tokens.font.weight;
