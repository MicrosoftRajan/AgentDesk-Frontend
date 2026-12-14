import { useState } from "react";
import { View, useWindowDimensions } from "react-native";

import { Text } from "@/shared/components/ui";

import type { Starter } from "../view-model";
import { HeroAiLogo } from "./HeroAiLogo";
import { StarterCards } from "./StarterCards";

/* Plan 71: an empty conversation. The animated logo in the centre, the greeting, the session's own
intro (what this assistant can and can't do, in its language), then the "Try asking" cards. Short
screens (a phone with the keyboard up) get the smaller logo; the conversation scrolls if needed. */

const WIDE_FROM = 600;
const SHORT_BELOW = 700;

export function AssistantWelcome({
  intro,
  starters,
  disabled,
  onPick,
}: {
  intro: string;
  starters: readonly Starter[];
  disabled: boolean;
  onPick: (prompt: string) => void;
}) {
  const [width, setWidth] = useState(0);
  const short = useWindowDimensions().height < SHORT_BELOW;
  const wide = width >= WIDE_FROM;

  return (
    <View className="w-full flex-1 items-center justify-center gap-7 py-4" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View className="items-center gap-5">
        <View className={short ? "py-2" : "py-4"}>
          <HeroAiLogo size={short ? "compact" : "hero"} />
        </View>
        <View className="max-w-[520px] items-center gap-2 px-2">
          <Text variant={wide ? "h2" : "h3"} accessibilityRole="header" className="text-center">
            How can I help you today?
          </Text>
          <Text variant="body" tone="secondary" className="text-center">
            Your intelligent clinic assistant is ready to help.
          </Text>
          <Text variant="caption" tone="tertiary" className="text-center">
            {intro}
          </Text>
        </View>
      </View>
      <StarterCards starters={starters} columnWidth={width} disabled={disabled} onPick={onPick} />
    </View>
  );
}
