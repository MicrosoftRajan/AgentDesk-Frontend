import type { StyleProp, ViewStyle } from "react-native";

/** Radius names from the design tokens (`radius` in tokens.json). */
export type SkeletonRadius = "sm" | "md" | "lg" | "xl" | "2xl" | "full";

export type SkeletonProps = {
  /** Size and shape via classes, e.g. "h-4 w-32" or "size-10 rounded-full". The main API. */
  className?: string;
  /** Optional numeric or percentage size, for when a class can't express it. */
  width?: ViewStyle["width"];
  height?: ViewStyle["height"];
  /** Token radius; overrides the default `rounded-sm`. */
  radius?: SkeletonRadius;
  /** Circle: radius full. Pair with a square size (`size-10`, or equal width and height). */
  circle?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * The block's classes. `cn` only joins strings, so two classes for the same property would be
 * settled by stylesheet order, not by which came last. A default (h-4, rounded-sm) is therefore
 * added only when the caller hasn't set that property itself.
 */
export function blockClass({ className = "", radius, circle, height }: Pick<SkeletonProps, "className" | "radius" | "circle" | "height">) {
  const sized = height !== undefined || /(^|\s)(h|size)-/.test(className);
  const rounded = /(^|\s)rounded(-|\s|$)/.test(className);
  const shape = circle ? "rounded-full" : radius ? radiusClass[radius] : rounded ? "" : "rounded-sm";
  return ["overflow-hidden bg-surface-secondary", sized ? "" : "h-4", shape, className].filter(Boolean).join(" ");
}

/** `fallback` unless `className` already sets width (w-*, size-*, flex-1, flex-[n]). */
export function defaultWidth(className: string | undefined, fallback: string) {
  return className && /(^|\s)(w|size|flex)-/.test(className) ? "" : fallback;
}

export const radiusClass: Record<SkeletonRadius, string> = {
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
  full: "rounded-full",
};
