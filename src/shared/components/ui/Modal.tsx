import type { ReactNode } from "react";
import { Modal as RNModal, Pressable, View } from "react-native";
import Animated from "react-native-reanimated";

import { cn } from "@/shared/lib/cn";

import { dialogFit, KeyboardOverlay } from "./KeyboardArea";
import { dialogIn } from "./motion-presets";
import { Text } from "./Text";

export type ModalProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Body content. */
  children?: ReactNode;
  /** Buttons, laid out in a row (stacked on narrow screens by the caller if needed). */
  actions?: ReactNode;
  /** Tapping the backdrop closes the dialog. Turn off for consequential confirmations. */
  dismissible?: boolean;
  className?: string;
};

/**
 * Centered dialog for short confirmations (approve a card, cancel a visit). Radius 20.
 * For picking or composing, use BottomSheet instead.
 */
export function Modal({
  visible,
  onClose,
  title,
  description,
  children,
  actions,
  dismissible = true,
  className,
}: ModalProps) {
  return (
    <RNModal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardOverlay className="flex-1 items-center justify-center px-5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          disabled={!dismissible}
          onPress={onClose}
          className="absolute inset-0 bg-overlay"
        />
        <Animated.View
          entering={dialogIn}
          style={dialogFit}
          accessibilityViewIsModal
          aria-modal
          role="dialog"
          aria-label={title}
          className={cn(
            "w-full max-w-[480px] gap-4 rounded-xl bg-surface p-6 shadow-overlay native:corner-squircle",
            className,
          )}
        >
          <View className="gap-1.5">
            <Text variant="h4" accessibilityRole="header">
              {title}
            </Text>
            {description ? (
              <Text variant="body-sm" tone="secondary">
                {description}
              </Text>
            ) : null}
          </View>
          {children}
          {actions ? <View className="flex-row justify-end gap-3 pt-2">{actions}</View> : null}
        </Animated.View>
      </KeyboardOverlay>
    </RNModal>
  );
}
