import { Pressable, View, type PressableProps, type ViewProps } from "react-native";

import { cn } from "@/shared/lib/cn";

/* Standard cards are radius lg (16); feature cards xl (20) or 2xl (24). Group content with
   background and hairlines first — a card is for a distinct, self-contained object. */
const tones = {
  surface: "bg-surface shadow-card",
  outline: "border border-border bg-surface",
  secondary: "bg-surface-secondary",
  accent: "bg-accent",
  "accent-soft": "bg-accent-soft",
} as const;

const paddings = {
  none: "",
  sm: "p-3",
  md: "p-4",
  lg: "p-6",
} as const;

const radii = {
  lg: "rounded-lg",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
} as const;

type CardStyleProps = {
  tone?: keyof typeof tones;
  padding?: keyof typeof paddings;
  radius?: keyof typeof radii;
  className?: string;
};

function cardClass({ tone = "surface", padding = "md", radius = "lg", className }: CardStyleProps) {
  return cn("native:corner-squircle overflow-hidden", tones[tone], paddings[padding], radii[radius], className);
}

export type CardProps = ViewProps & CardStyleProps;

export function Card({ tone, padding, radius, className, ...props }: CardProps) {
  return <View className={cardClass({ tone, padding, radius, className })} {...props} />;
}

export type PressableCardProps = Omit<PressableProps, "style"> & CardStyleProps;

/** A card that is itself the tap target, e.g. a tile that opens a detail screen. */
export function PressableCard({ tone, padding, radius, className, ...props }: PressableCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      className={cardClass({
        tone,
        padding,
        radius,
        className: cn(
          "web:transition web:hover:opacity-90 active:opacity-80 web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
          className,
        ),
      })}
      {...props}
    />
  );
}
