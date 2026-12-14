import { useEffect, useRef, type ReactNode } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";
import Animated, { LayoutAnimationConfig } from "react-native-reanimated";

import { Text } from "@/shared/components/ui";
import { fadeIn, rowIn } from "@/shared/components/ui/motion-presets";
import { cn } from "@/shared/lib/cn";

import { AssistantAvatar } from "./HeroAiLogo";
import { TypingIndicator } from "./TypingIndicator";

/* Plan 71: the scrolling conversation shared by the staff and patient panels. While it is empty it
shows the welcome, centred (it fades back in after New conversation); the first message then rises
in in its place. New messages rise in (rowIn); the ones already there when the panel opens don't
replay (skipEntering). The typing indicator shows while a reply is on its way. All presets honour
Reduce Motion. */

export function AssistantThread({
  empty,
  welcome,
  busy,
  messageCount,
  children,
}: {
  empty: boolean;
  welcome: ReactNode;
  busy: boolean;
  messageCount: number;
  children: ReactNode;
}) {
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (!empty) scroll.current?.scrollToEnd({ animated: true });
  }, [messageCount, busy, empty]);

  return (
    <ScrollView ref={scroll} className="flex-1" contentContainerClassName="grow gap-4 py-2" keyboardShouldPersistTaps="handled">
      <LayoutAnimationConfig skipEntering>
        {empty ? (
          <Animated.View key="welcome" entering={fadeIn} className="flex-1">
            {welcome}
          </Animated.View>
        ) : (
          children
        )}
        {busy ? (
          <Animated.View key="typing" entering={fadeIn}>
            <TypingIndicator />
          </Animated.View>
        ) : null}
      </LayoutAnimationConfig>
    </ScrollView>
  );
}

/** One message, rising in when it is new. */
export function MessageRow({ children }: { children: ReactNode }) {
  return <Animated.View entering={rowIn}>{children}</Animated.View>;
}

/** What the person typed: accent bubble, right-aligned. */
export function UserBubble({ text }: { text: string }) {
  return (
    <View className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-accent px-4 py-2.5">
      <Text variant="body-sm" tone="onAccent">
        {text}
      </Text>
    </View>
  );
}

/**
 * The assistant's text on a glass card, with the small AI mark at the start of each turn. Choices,
 * slots, drafts and cards follow as `children`, aligned with the text.
 */
export function AssistantBubble({ text, error, showAvatar, children }: { text: string; error: boolean; showAvatar: boolean; children?: ReactNode }) {
  return (
    <View className="max-w-[95%] flex-row gap-2 self-start">
      <View className="w-6 pt-1.5">{showAvatar ? <AssistantAvatar /> : null}</View>
      <View className="shrink gap-2">
        <View
          className={cn(
            "self-start rounded-2xl rounded-bl-md border border-border px-4 py-2.5",
            error ? "bg-danger-soft" : "bg-surface/90",
          )}
        >
          <Text variant="body-sm">{text}</Text>
        </View>
        {children}
      </View>
    </View>
  );
}
