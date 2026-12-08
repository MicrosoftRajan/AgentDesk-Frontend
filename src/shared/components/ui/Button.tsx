import { useId, type ReactNode } from "react";
import { ActivityIndicator, Pressable, type PressableProps } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";
import type { ColorToken } from "@/shared/theme";

import { Text, type TextTone } from "./Text";

/*
 * Pill buttons. Each variant owns its rest / hover (web) / pressed colors; focus-visible draws an
 * accent ring on web. Sizes follow tokens.json `size.button`: sm 36, md 44, lg 48.
 */
const variants = {
  primary: {
    box: "bg-accent web:hover:bg-accent-hover active:bg-accent-pressed",
    text: "onAccent",
    spinner: "on-accent",
  },
  secondary: {
    box: "bg-surface-secondary web:hover:opacity-90 active:opacity-75",
    text: "default",
    spinner: "text",
  },
  outline: {
    box: "border border-border bg-transparent web:hover:bg-surface-secondary active:bg-surface-secondary",
    text: "default",
    spinner: "text",
  },
  text: {
    box: "bg-transparent web:hover:opacity-75 active:opacity-60",
    text: "accent",
    spinner: "accent",
  },
  /** Low-emphasis destructive action, e.g. "Cancel appointment" beside other actions. */
  "text-danger": {
    box: "bg-transparent web:hover:opacity-75 active:opacity-60",
    text: "danger",
    spinner: "danger",
  },
  destructive: {
    box: "bg-danger web:hover:opacity-90 active:opacity-80",
    text: "onAccent",
    spinner: "on-accent",
  },
  /** Always-light onboarding, sign-up and setup: the main action, whatever the app theme. */
  light: {
    box: "bg-onboard-light-accent web:hover:opacity-90 active:opacity-80",
    text: "lightOnAccent",
    spinner: "onboard-light-on-accent",
  },
  /** Always-light low-emphasis action. */
  "light-text": {
    box: "bg-transparent web:hover:opacity-75 active:opacity-60",
    text: "lightAccent",
    spinner: "onboard-light-accent",
  },
  /** Gradient pill for the single main action on sign-in. */
  hero: { box: "overflow-hidden web:hover:opacity-90 active:opacity-85", text: "onHero", spinner: "on-hero" },
} as const satisfies Record<string, { box: string; text: TextTone; spinner: ColorToken }>;

const sizes = {
  sm: { box: "h-9 px-4 gap-1.5", text: "label", weight: "font-inter-semibold", hitSlop: 4 },
  md: { box: "h-11 px-5 gap-2", text: "button", weight: "", hitSlop: 0 },
  lg: { box: "h-12 px-6 gap-2", text: "button", weight: "", hitSlop: 0 },
} as const;

function HeroFill() {
  const from = useThemeColor("hero-from");
  const mid = useThemeColor("hero-mid");
  const to = useThemeColor("hero-to");
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ position: "absolute", top: 0, left: 0 }}
    >
      <Defs>
        <LinearGradient id={`${id}hero`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={from} />
          <Stop offset="0.42" stopColor={mid} />
          <Stop offset="0.58" stopColor={mid} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id}hero)`} />
    </Svg>
  );
}

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  className?: string;
};

export function Button({
  title,
  variant = "primary",
  size = "lg",
  loading = false,
  disabled = false,
  icon,
  className,
  hitSlop,
  ...props
}: ButtonProps) {
  const v = variants[variant];
  const s = sizes[size];
  const spinnerColor = useThemeColor(v.spinner);
  const inactive = !!disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      // sm is 36 tall; the slop keeps the touch target at 44.
      hitSlop={hitSlop ?? (s.hitSlop || undefined)}
      className={cn(
        "flex-row items-center justify-center rounded-full",
        "web:transition web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
        s.box,
        v.box,
        disabled && "opacity-40",
        className,
      )}
      {...props}
    >
      {variant === "hero" ? <HeroFill /> : null}
      {loading ? (
        <ActivityIndicator color={spinnerColor} />
      ) : (
        <>
          {icon}
          <Text variant={s.text} tone={v.text} className={s.weight}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}
