import { Pressable, type PressableProps } from "react-native";
import Svg, { Path } from "react-native-svg";

import { providers, type Provider } from "@/shared/brand/providers";
import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { cn } from "@/shared/lib/cn";
import type { ColorToken } from "@/shared/theme";

import { Text } from "./Text";

function LogoPath({ d, color }: { d: string; color: ColorToken }) {
  return <Path d={d} fill={useThemeColor(color)} />;
}

export type SocialButtonProps = Omit<PressableProps, "children" | "style"> & {
  provider: Provider;
  className?: string;
};

/** Glass "continue with" button for the auth screens. */
export function SocialButton({ provider, disabled, className, ...props }: SocialButtonProps) {
  const p = providers[provider];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue with ${p.label}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      className={cn(
        "h-12 flex-row items-center justify-center gap-3 rounded-full border border-glass-border bg-glass-fill px-4 web:hover:bg-glass-fill-strong active:bg-glass-fill-strong",
        disabled && "opacity-40",
        className,
      )}
      {...props}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24">
        {p.paths.map((path) => (
          <LogoPath key={path.d} d={path.d} color={path.color} />
        ))}
      </Svg>
      <Text variant="body" tone="glass">
        {p.label}
      </Text>
    </Pressable>
  );
}
