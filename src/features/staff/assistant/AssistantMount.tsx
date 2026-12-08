import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { curves, motion } from "@/shared/theme";

import { AssistantBackdrop } from "../components/assistant/AssistantBackdrop";
import { AssistantPanel } from "../components/assistant/AssistantPanel";
import { LauncherPill } from "../components/assistant/LauncherPill";
import type { StaffRole } from "../demo/types";
import { useAssistantSession } from "./useAssistantSession";

/* AgentDesk AI in the staff shell (plan 36d). It opens full screen over the whole staff app
(sidebar, top bar and phone tabs) on every screen size, above an animated gradient.
StaffShell loads this file only behind the literal demo guard, so none of the assistant code or
text is in a production bundle. */

export type AssistantMountProps = {
  userId: string;
  role: StaffRole;
  open: boolean;
  onClose: () => void;
};

/** The top-bar button. A label on wide screens, an icon on phones; gradient while open (plan 37). */
export function AssistantLauncher({ open, compact, onPress }: { open: boolean; compact: boolean; onPress: () => void }) {
  return <LauncherPill open={open} compact={compact} onPress={onPress} />;
}

/**
 * Keeps the Modal mounted until the closing fade has finished. Opening shows it at once and
 * fades and scales it in. Reopening mid-close cancels the close, so the layer never vanishes.
 * With Reduce Motion, both happen instantly.
 */
function usePresence(open: boolean) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(open);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (open) {
      setShown(true);
      progress.value = withTiming(1, { duration: reduceMotion ? 0 : motion.slow, easing: Easing.bezier(...curves.emphasized) });
      return;
    }
    progress.value = withTiming(0, { duration: reduceMotion ? 0 : motion.normal, easing: Easing.bezier(...curves.standard) }, (finished) => {
      if (finished) scheduleOnRN(setShown, false);
    });
  }, [open, reduceMotion, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.98 + progress.value * 0.02 }],
  }));
  return { shown, style };
}

function Session({ userId, role, open, onClose }: AssistantMountProps) {
  // Mounted for the whole staff session: closing the layer keeps the conversation.
  const { conversation, dispatch } = useAssistantSession(userId, role);
  const { shown, style } = usePresence(open);

  // onRequestClose: Android back button, and Escape on the web (react-native-web's Modal listens
  // for it and also traps focus inside the layer).
  return (
    <Modal visible={shown} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={style} className="flex-1" accessibilityViewIsModal role="dialog" aria-modal aria-label="AgentDesk AI">
        {/* Mounted only while shown: its animation loops stop when the assistant closes. */}
        <AssistantBackdrop />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}
          className="flex-1 pb-safe pt-safe"
        >
          <AssistantPanel
            role={role}
            conversation={conversation}
            dispatch={dispatch}
            onClose={onClose}
            onNavigate={onClose}
            autoFocus={Platform.OS === "web"}
          />
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

/** Keyed by user and role: a different staff member or role starts a fresh conversation. */
export function AssistantMount(props: AssistantMountProps) {
  return <Session key={`${props.userId}:${props.role}`} {...props} />;
}
