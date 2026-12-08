import { sizes as tokenSizes, tokens } from "@agentdesk/design-tokens";
import { View } from "react-native";

import { cn } from "@/shared/lib/cn";

import { Card, type CardProps } from "../Card";
import { Skeleton } from "./SkeletonBlock";
import { defaultWidth } from "./types";

/* Shapes built from the one shimmer block. Every size mirrors a real component or token, so the
   layout does not jump when content replaces the skeleton. */

type TextVariant = "h2" | "h3" | "h4" | "body" | "body-sm" | "label" | "caption";

/**
 * A `Text` variant's size from the typography tokens: `box` is its line height, `bar` a glyph-height
 * bar inside it (font size − 2). Numbers, not classes, so no new utility classes are needed.
 */
function lineSize(variant: TextVariant) {
  const { size, lineHeight } = tokens.fontSize[tokens.typography[variant].size as keyof typeof tokens.fontSize];
  return { box: lineHeight, bar: size - 2 };
}

export type SkeletonTextVariant = TextVariant;

/** One line of text: takes the variant's full line height, so a real line drops in without a shift. */
export function SkeletonLine({ variant = "body", className }: { variant?: SkeletonTextVariant; className?: string }) {
  const { box, bar } = lineSize(variant);
  return (
    <View style={{ height: box }} className={cn(defaultWidth(className, "w-full"), "justify-center", className)}>
      <Skeleton height={bar} className="w-full" />
    </View>
  );
}

export type SkeletonTextProps = {
  lines?: number;
  /** Match a `Text` variant. Without one, lines are the original 16px bars with an 8px gap. */
  variant?: SkeletonTextVariant;
  className?: string;
  /** What is loading, for screen readers. Never a name or other personal data. */
  label?: string;
};

/** A paragraph of skeleton lines; the last one is shorter. */
export function SkeletonText({ lines = 3, variant, className, label = "Loading" }: SkeletonTextProps) {
  const lastWidth = (i: number) => (i === lines - 1 && lines > 1 ? "w-3/5" : "w-full");
  return (
    <View accessible accessibilityLabel={label} aria-busy className={cn(variant ? "" : "gap-2", className)}>
      {Array.from({ length: lines }, (_, i) =>
        variant ? (
          <SkeletonLine key={i} variant={variant} className={lastWidth(i)} />
        ) : (
          <Skeleton key={i} className={lastWidth(i)} />
        ),
      )}
    </View>
  );
}

export type SkeletonAvatarSize = keyof typeof tokenSizes.avatar;

/** Same box as `Avatar` (sm 40, md 56, lg 80). */
export function SkeletonAvatar({ size = "md", className }: { size?: SkeletonAvatarSize; className?: string }) {
  const pixel = tokenSizes.avatar[size];
  return <Skeleton circle width={pixel} height={pixel} className={cn("shrink-0", className)} />;
}

const buttonHeights = { sm: "h-9", md: "h-11", lg: "h-12" } as const;

/** Same height and pill shape as `Button`. Width via `className` (default w-28). */
export function SkeletonButton({ size = "md", className }: { size?: keyof typeof buttonHeights; className?: string }) {
  return <Skeleton radius="full" className={cn(defaultWidth(className, "w-28"), buttonHeights[size], className)} />;
}

/** Same box as `Icon` (sm 16, md 20, lg 24): a chevron or a row icon. */
export function SkeletonIcon({ size = "sm", circle = false }: { size?: keyof typeof tokenSizes.icon; circle?: boolean }) {
  const pixel = tokenSizes.icon[size];
  return <Skeleton circle={circle} radius={circle ? undefined : "sm"} width={pixel} height={pixel} className="shrink-0" />;
}

/** Same box as `Badge` (h-6, pill). */
export function SkeletonBadge({ className }: { className?: string }) {
  return <Skeleton radius="full" className={cn("h-6 self-start", defaultWidth(className, "w-20"), className)} />;
}

/** An image or media placeholder. Give a height class, or an `aspect` ratio (width / height). */
export function SkeletonImage({ aspect, className }: { aspect?: number; className?: string }) {
  return <Skeleton radius="lg" style={aspect ? { aspectRatio: aspect } : undefined} className={cn(defaultWidth(className, "w-full"), className)} />;
}

/** The real `Card` (outline by default), so border, radius and padding match exactly. */
export function SkeletonCard({ tone = "outline", ...props }: CardProps) {
  return <Card tone={tone} {...props} />;
}

export type SkeletonListItemProps = {
  /** Leading avatar size, an icon circle (`icon` 36 / `icon-lg` 40), or none. */
  leading?: SkeletonAvatarSize | "icon" | "icon-lg" | null;
  lines?: number;
  trailing?: "badge" | "chevron" | null;
  /** `staff`: px-5 py-3 gap-4 (staff lists). `patient`: p-4 gap-3 (patient lists). */
  density?: "staff" | "patient";
  /** A top hairline, as rows inside one bordered list have. */
  divider?: boolean;
  className?: string;
};

/** A list row: leading avatar or icon, a label and caption, an optional trailing badge or chevron. */
export function SkeletonListItem({
  leading = "sm",
  lines = 2,
  trailing = null,
  density = "staff",
  divider = false,
  className,
}: SkeletonListItemProps) {
  return (
    <View
      className={cn(
        "flex-row items-center",
        density === "staff" ? "gap-4 px-5 py-3" : "gap-3 p-4",
        divider && "border-t border-border",
        className,
      )}
    >
      {leading === "icon" ? (
        <Skeleton circle className="size-9 shrink-0" />
      ) : leading === "icon-lg" ? (
        <Skeleton circle className="size-10 shrink-0" />
      ) : leading ? (
        <SkeletonAvatar size={leading} />
      ) : null}
      <View className="min-w-0 flex-1">
        <SkeletonLine variant="label" className="w-1/2" />
        {lines > 1 ? <SkeletonLine variant="caption" className="w-1/3" /> : null}
        {lines > 2 ? <SkeletonLine variant="caption" className="w-2/5" /> : null}
      </View>
      {trailing === "badge" ? <SkeletonBadge /> : null}
      {trailing === "chevron" ? <SkeletonIcon /> : null}
    </View>
  );
}

export type SkeletonTableRowProps = {
  /** The real table's column classes, e.g. ["w-44", "flex-1", "flex-1", "w-28"]. */
  columns: string[];
  /** A leading avatar inside the first column. */
  avatar?: boolean;
  divider?: boolean;
  className?: string;
};

/** A table row with the same column widths as the real table, so nothing shifts on load. */
export function SkeletonTableRow({ columns, avatar = false, divider = true, className }: SkeletonTableRowProps) {
  return (
    <View className={cn("flex-row items-center gap-4 px-5 py-3", divider && "border-t border-border", className)}>
      {columns.map((col, i) => (
        <View key={i} className={cn("min-w-0 flex-row items-center gap-3", col)}>
          {avatar && i === 0 ? <SkeletonAvatar size="sm" /> : null}
          <View className="min-w-0 flex-1">
            <SkeletonLine variant="body-sm" className={i === 0 ? "w-3/4" : "w-3/5"} />
            {avatar && i === 0 ? <SkeletonLine variant="caption" className="w-1/2" /> : null}
          </View>
        </View>
      ))}
    </View>
  );
}
