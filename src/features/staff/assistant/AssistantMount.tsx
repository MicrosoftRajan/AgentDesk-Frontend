import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { curves, motion } from "@/shared/theme";

import { AssistantBackdrop } from "../components/assistant/AssistantBackdrop";
import { AssistantPanel } from "../components/assistant/AssistantPanel";
import { LauncherPill } from "../components/assistant/LauncherPill";
import type { FrontDeskRole } from "../nav";
import type { AssistantSession } from "./view-model";

/* AgentDesk AI in the staff shell (plan 36d). It opens full screen over the whole staff app
(sidebar, top bar and phone tabs) on every screen size, above an animated gradient.
This file is the shared layer only (plan 70e §1): it renders whatever session it is given.
DemoAssistantMount gives it the sample engine, LiveAssistantMount the server. StaffShell loads each
of those only behind its own literal guard, so neither is bundled when its switch is off. */

export type AssistantMountProps = {
  userId: string;
  role: FrontDeskRole;
  open: boolean;
  onClose: () => void;
};

/** The top-bar button. A label on wide screens, an icon on phones; gradient while open (plan 37). */
export function AssistantLauncher({ open, compact, onPress }: { open: boolean; compact: boolean; onPress: () => void }) {
  return <LauncherPill open={open} compact={compact} onPress={onPress} />;
}

/**
 * Keeps the Modal mounted until the closing fade has finished. Opening shows it at once (the layer
 * is visible whenever `open` is true) and fades and scales it in. Reopening mid-close cancels the
 * close, so the layer never vanishes. With Reduce Motion, both happen instantly.
 *
 * 2026-12-21 fix: the layer used to be shown by a state update made while rendering (plan 77). On the
 * web that update was dropped in the full staff shell (reproduced in Chrome: `open` true, `shown`
 * false, nothing set it back), so Ask AI did nothing. Visibility now follows `open` directly;
 * `lingering` only keeps the layer mounted for the closing fade, and is set from animation callbacks.
 */
function usePresence(open: boolean) {
  const reduceMotion = useReducedMotion();
  const [lingering, setShown] = useState(open);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (open) {
      progress.value = withTiming(1, { duration: reduceMotion ? 0 : motion.slow, easing: Easing.bezier(...curves.emphasized) }, (finished) => {
        if (finished) scheduleOnRN(setShown, true);
      });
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
  return { shown: open || lingering, style };
}

/** The full-screen layer. Its session hook is mounted for the whole staff session, so closing keeps the conversation. */
export function AssistantLayer({ role, session, open, onClose }: { role: FrontDeskRole; session: AssistantSession; open: boolean; onClose: () => void }) {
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
            session={session}
            onClose={onClose}
            onNavigate={onClose}
            autoFocus={Platform.OS === "web"}
          />
        </KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}
