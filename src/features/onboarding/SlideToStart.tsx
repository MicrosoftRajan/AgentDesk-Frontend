import { useRef } from "react";
import { Pressable, View } from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Icon } from "@/shared/components/ui";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { curves, motion } from "@/shared/theme";

import { slideCompletes, slideOffset, slideProgress, slideTrack } from "./lib/slide";

const KNOB = 52;
const INSET = 6;

/**
 * The last onboarding page's black "slide to start" bar: a blue heart knob on the left, ››› in the
 * middle, a check on the right. Drag the knob to the check, or tap the check, to continue.
 * The check is the only element screen readers see ("Get started"); the knob is a pointer extra.
 * Gesture Handler and Reanimated run on the UI thread natively and on web as well.
 */
export function SlideToStart({ onComplete, disabled }: { onComplete: () => void; disabled?: boolean }) {
  const reduceMotion = useReducedMotion();
  const track = useSharedValue(0);
  const x = useSharedValue(0);
  const done = useSharedValue(false);
  // Guards the tap path too, so a drag and a tap can't both continue.
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onComplete();
  };

  const pan = usePanGesture({
    enabled: !disabled,
    activeOffsetX: [-6, 6],
    onUpdate: (e) => {
      "worklet";
      if (done.get()) return;
      x.set(slideOffset(e.translationX, track.get()));
    },
    onDeactivate: () => {
      "worklet";
      if (done.get()) return;
      const end = track.get();
      if (slideCompletes(slideProgress(x.get(), end))) {
        done.set(true);
        if (reduceMotion) {
          x.set(end);
          scheduleOnRN(finish);
        } else {
          x.set(
            withTiming(end, { duration: motion.normal, easing: Easing.bezier(...curves.emphasized) }, () => {
              scheduleOnRN(finish);
            }),
          );
        }
      } else {
        // Clamped: the knob must not overshoot past the start and out of the bar.
        x.set(reduceMotion ? 0 : withSpring(0, { damping: 22, stiffness: 260, overshootClamping: true }));
      }
    },
  });

  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  // The chevrons fade as the knob passes over them.
  const hintStyle = useAnimatedStyle(() => ({ opacity: 1 - slideProgress(x.get(), track.get()) }));

  const tap = () => {
    if (done.get()) return;
    done.set(true);
    if (reduceMotion) {
      x.set(track.get());
      finish();
    } else {
      x.set(withTiming(track.get(), { duration: motion.normal, easing: Easing.bezier(...curves.emphasized) }));
      setTimeout(finish, motion.normal);
    }
  };

  return (
    <GestureHandlerRootView style={{ alignSelf: "stretch" }}>
      <View
        onLayout={(e) => track.set(slideTrack(e.nativeEvent.layout.width, KNOB, INSET))}
        className="h-16 flex-row items-center justify-center rounded-full bg-onboard-ink"
        style={{ opacity: disabled ? 0.6 : 1 }}
      >
        <Animated.View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="flex-row items-center"
          style={hintStyle}
        >
          <View style={{ opacity: 0.35 }}>
            <Icon name="chevron-right" tone="glass" />
          </View>
          <View style={{ opacity: 0.6, marginLeft: -10 }}>
            <Icon name="chevron-right" tone="glass" />
          </View>
          <View style={{ marginLeft: -10 }}>
            <Icon name="chevron-right" tone="glass" />
          </View>
        </Animated.View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Get started"
          accessibilityHint="Opens sign-up"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={tap}
          className="absolute items-center justify-center rounded-full border border-onboard-line active:opacity-70"
          style={{ right: INSET, width: KNOB, height: KNOB }}
        >
          <Icon name="check" tone="glass" />
        </Pressable>

        <GestureDetector gesture={pan} userSelect="none" touchAction="pan-y">
          <Animated.View
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="absolute items-center justify-center rounded-full bg-onboard-mid"
            style={[{ left: INSET, width: KNOB, height: KNOB, cursor: "grab" } as object, knobStyle]}
          >
            <Icon name="heart" tone="glass" />
          </Animated.View>
        </GestureDetector>
      </View>
    </GestureHandlerRootView>
  );
}
