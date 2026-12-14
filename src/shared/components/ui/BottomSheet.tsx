import type { ReactNode } from "react";
import { Modal as RNModal, Pressable, ScrollView, View } from "react-native";
import Animated from "react-native-reanimated";

import { cn } from "@/shared/lib/cn";

import { IconButton } from "./IconButton";
import { Icon } from "./Icon";
import { KeyboardOverlay, useSheetKeyboardScroll } from "./KeyboardArea";
import { sheetIn } from "./motion-presets";
import { Text } from "./Text";

export type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Pinned under the scrolling content, e.g. a primary Button. */
  footer?: ReactNode;
  className?: string;
};

/**
 * Sheet from the bottom edge for picking and composing (a slot list, a long select). Radius 24
 * on the top corners, max width 560 so it stays a sheet on wide web screens.
 * Closes on backdrop tap, the close button, or the Android back button.
 */
export function BottomSheet({ visible, onClose, title, children, footer, className }: BottomSheetProps) {
  const scroll = useSheetKeyboardScroll();
  return (
    <RNModal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardOverlay className="flex-1 justify-end">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
          onPress={onClose}
          className="absolute inset-0 bg-overlay"
        />
        <Animated.View
          entering={sheetIn}
          accessibilityViewIsModal
          aria-modal
          role="dialog"
          aria-label={title}
          className={cn(
            "max-h-[85%] w-full max-w-[560px] self-center rounded-t-2xl bg-surface pb-safe shadow-overlay native:corner-squircle",
            className,
          )}
        >
          <View className="items-center pt-2">
            <View className="h-1 w-9 rounded-full bg-border" />
          </View>
          <View className="min-h-13 flex-row items-center justify-between gap-3 pl-5 pr-3">
            <Text variant="h4" accessibilityRole="header" className="flex-1" numberOfLines={1}>
              {title ?? ""}
            </Text>
            <IconButton
              accessibilityLabel="Close"
              variant="ghost"
              size="sm"
              icon={<Icon name="close" tone="secondary" />}
              onPress={onClose}
            />
          </View>
          <ScrollView ref={scroll} className="shrink" contentContainerClassName="gap-3 px-5 pb-4" keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View className="gap-3 border-t border-border px-5 pt-4 pb-2">{footer}</View> : null}
        </Animated.View>
      </KeyboardOverlay>
    </RNModal>
  );
}
