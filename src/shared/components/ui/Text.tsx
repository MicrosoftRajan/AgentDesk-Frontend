import { Text as RNText, type TextProps as RNTextProps } from "react-native";

import { cn } from "@/shared/lib/cn";

/* Type ramp from tokens.json `typography`. Weight is the font family (static Inter files). */
const variants = {
  display: "font-inter-semibold text-display",
  h1: "font-inter-semibold text-h1",
  h2: "font-inter-semibold text-h2",
  h3: "font-inter-semibold text-h3",
  h4: "font-inter-semibold text-h4",
  body: "font-inter text-body",
  "body-sm": "font-inter text-body-sm",
  caption: "font-inter text-caption",
  label: "font-inter-medium text-label",
  button: "font-inter-semibold text-button",
} as const;

const tones = {
  default: "text-text",
  secondary: "text-text-secondary",
  tertiary: "text-text-tertiary",
  accent: "text-accent",
  onAccent: "text-on-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
  glass: "text-glass-text",
  glassMuted: "text-glass-muted",
  glassDanger: "text-glass-danger",
  onHero: "text-on-hero",
  /* Fixed light palette for onboarding and sign-up: these stay light whatever the theme. */
  light: "text-onboard-light-ink",
  lightMuted: "text-onboard-light-muted",
  lightTertiary: "text-onboard-light-tertiary",
  lightAccent: "text-onboard-light-accent",
  lightOnAccent: "text-onboard-light-on-accent",
  lightDanger: "text-onboard-light-danger",
} as const;

const defaultTones: Record<TextVariant, TextTone> = {
  display: "default",
  h1: "default",
  h2: "default",
  h3: "default",
  h4: "default",
  body: "default",
  "body-sm": "default",
  caption: "secondary",
  label: "default",
  button: "default",
};

export type TextVariant = keyof typeof variants;
export type TextTone = keyof typeof tones;

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  className?: string;
};

/* Plan 72 F5 (native only; the website uses Text.web.tsx, the v1.0 file): Android adds font padding
above every line, which pushes text off the centre line of the icons beside it. iOS ignores this prop. */
const NO_FONT_PADDING = { includeFontPadding: false } as const;

export function Text({ variant = "body", tone, className, style, ...props }: TextProps) {
  return (
    <RNText
      className={cn(variants[variant], tones[tone ?? defaultTones[variant]], className)}
      style={[NO_FONT_PADDING, style]}
      {...props}
    />
  );
}
