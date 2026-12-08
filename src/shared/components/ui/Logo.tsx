import { Text as RNText, View } from "react-native";

import { cn } from "@/shared/lib/cn";

import { BrandMark } from "./BrandMark";

const sizes = {
  sm: { mark: 28, text: "text-h4", gap: "gap-2" },
  md: { mark: 36, text: "text-h3", gap: "gap-2.5" },
  lg: { mark: 48, text: "text-h2", gap: "gap-3" },
} as const;

export type LogoProps = {
  variant?: "full" | "mark" | "wordmark";
  size?: keyof typeof sizes;
  /** Wordmark color only; the mark reads on every surface. */
  tone?: "default" | "onAccent" | "light";
  className?: string;
};

const wordTones = {
  default: { agent: "text-text", desk: "text-accent" },
  onAccent: { agent: "text-on-accent", desk: "text-on-accent" },
  /** Fixed light colours for onboarding and sign-up. */
  light: { agent: "text-onboard-light-ink", desk: "text-onboard-light-accent" },
} as const;

/** AgentDesk mark and wordmark. Announced once as "AgentDesk". */
export function Logo({ variant = "full", size = "md", tone = "default", className }: LogoProps) {
  const s = sizes[size];
  const w = wordTones[tone];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="AgentDesk"
      className={cn("flex-row items-center self-start", s.gap, className)}
    >
      {variant !== "wordmark" ? <BrandMark size={s.mark} /> : null}
      {variant !== "mark" ? (
        <RNText
          className={cn(
            "font-inter-bold tracking-tight",
            s.text,
            w.agent,
          )}
        >
          Agent<RNText className={w.desk}>Desk</RNText>
        </RNText>
      ) : null}
    </View>
  );
}
