import type { ComponentRef, ReactNode, Ref } from "react";
import { Pressable, type PressableProps } from "react-native";

import { cn } from "@/shared/lib/cn";

const variants = {
  surface: "bg-surface-secondary web:hover:opacity-90 active:opacity-75",
  ghost: "bg-transparent web:hover:bg-surface-secondary active:bg-surface-secondary",
  soft: "bg-accent-soft web:hover:opacity-90 active:opacity-75",
  onAccent: "bg-on-accent/20 active:bg-on-accent/30",
  /** Always-light onboarding and sign-up. */
  light: "bg-onboard-light-chip web:hover:opacity-90 active:opacity-75",
} as const;

const sizes = {
  sm: "size-9",
  md: "size-11",
  lg: "size-14",
} as const;

export type IconButtonProps = Omit<PressableProps, "children" | "style"> & {
  /** Forwarded to the Pressable (React 19 passes ref as a prop), e.g. to anchor a popover. */
  ref?: Ref<ComponentRef<typeof Pressable>>;
  /** Required: the icon alone gives screen readers nothing to announce. */
  accessibilityLabel: string;
  icon: ReactNode;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  className?: string;
};

export function IconButton({
  icon,
  variant = "surface",
  size = "md",
  disabled,
  className,
  ...props
}: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      // sm is 36; the slop keeps the touch target at 44.
      hitSlop={size === "sm" ? 4 : undefined}
      className={cn(
        "items-center justify-center rounded-full",
        "web:transition web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
        sizes[size],
        variants[variant],
        disabled && "opacity-40",
        className,
      )}
      {...props}
    >
      {icon}
    </Pressable>
  );
}
