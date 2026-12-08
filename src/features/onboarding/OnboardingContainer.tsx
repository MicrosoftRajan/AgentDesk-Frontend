import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useReducer } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { Logo, Text } from "@/shared/components/ui";
import { markOnboarded } from "@/shared/onboarding/seen";
import { motion } from "@/shared/theme";

import { initialOnboarding, onboardingReducer, SLIDES } from "./lib/flow";
import { OnboardingPagination } from "./OnboardingPagination";
import { OnboardingSlide } from "./OnboardingSlide";
import { OnboardingVisual } from "./OnboardingVisual";
import { RoundNextButton } from "./RoundNextButton";
import { SlideToStart } from "./SlideToStart";

/** Width from which the headline and the picture sit side by side. */
const WIDE = 768;

/*
 * Three bold blue onboarding pages (prompt 43): white headline, AgentDesk mark, a round black »›
 * button, and a slide-to-start bar on the last page that opens sign-up. Always blue, whatever the
 * app theme. Shown once per device (shared/onboarding/seen).
 */
export function OnboardingContainer() {
  const { width } = useWindowDimensions();
  // Wide layout on tablets and desktop; phones in landscape keep the stacked layout.
  const wide = width >= WIDE;
  const [state, dispatch] = useReducer(onboardingReducer, initialOnboarding);
  const slide = SLIDES[state.page]!;
  const last = state.page === SLIDES.length - 1;

  // The flag is saved before leaving, so a reload goes to sign-in rather than back here.
  useEffect(() => {
    if (state.leaving) router.replace("/sign-up");
  }, [state.leaving]);

  const next = () => {
    if (last) void markOnboarded();
    dispatch({ type: "next" });
  };
  const skip = () => {
    void markOnboarded();
    dispatch({ type: "skip" });
  };
  const signIn = () => {
    void markOnboarded();
    router.replace("/sign-in");
  };

  const topBar = (
    <View className="h-14 flex-row items-center justify-between">
      {/* Logo is self-start; the wrapper lets the row centre it vertically. */}
      <View>
        <Logo size="sm" tone="onAccent" />
      </View>
      {!last ? <TextButton label="Skip" onPress={skip} disabled={state.leaving} /> : null}
    </View>
  );

  const headline = (
    <OnboardingSlide slideKey={`${slide.key}-title`}>
      <Text
        accessibilityRole="header"
        variant="display"
        tone="glass"
        className={wide ? "font-inter-bold text-[64px] leading-[70px]" : "font-inter-bold text-[44px] leading-[50px]"}
      >
        {slide.title}
      </Text>
    </OnboardingSlide>
  );

  const visual = (
    <OnboardingSlide slideKey={`${slide.key}-visual`} delay={motion.normal} style={{ flex: 1 }}>
      <OnboardingVisual visual={slide.visual} wide={wide} />
    </OnboardingSlide>
  );

  const footer = (
    <View className="gap-3">
      {slide.action === "slide" ? (
        <View className="gap-2">
          <OnboardingPagination
            count={SLIDES.length}
            page={state.page}
            disabled={state.leaving}
            onSelect={(page) => dispatch({ type: "goto", page })}
          />
          <SlideToStart onComplete={next} disabled={state.leaving} />
        </View>
      ) : (
        <View className="flex-row items-center justify-between">
          <OnboardingPagination
            count={SLIDES.length}
            page={state.page}
            disabled={state.leaving}
            onSelect={(page) => dispatch({ type: "goto", page })}
          />
          <RoundNextButton onPress={next} disabled={state.leaving} />
        </View>
      )}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Already have an account? Sign in"
        hitSlop={8}
        disabled={state.leaving}
        onPress={signIn}
        className="min-h-11 flex-row items-center justify-center gap-1 self-center active:opacity-60"
      >
        <Text variant="body-sm" tone="glassMuted">
          Already have an account?
        </Text>
        <Text variant="body-sm" tone="glass" className="font-inter-semibold underline">
          Sign In
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View className="flex-1 bg-onboard-mid">
      <StatusBar style="light" />
      {wide ? (
        <View className="w-full max-w-[1200px] flex-1 flex-row items-stretch gap-12 self-center px-10 py-8">
          <View className="max-w-[520px] justify-between gap-10" style={{ flex: 45 }}>
            {topBar}
            <View className="gap-10">
              {headline}
              {footer}
            </View>
          </View>
          <View className="max-h-[760px] self-center" style={{ flex: 55, height: "100%" }}>
            {visual}
          </View>
        </View>
      ) : (
        <View className="flex-1 gap-4 px-6 pb-safe pt-safe">
          {topBar}
          {/* Page 1 ends on its headline; the others lead with it, with the picture below. */}
          {slide.visual === "rings" ? (
            <>
              {visual}
              {headline}
            </>
          ) : (
            <>
              {headline}
              {visual}
            </>
          )}
          <View className="pb-2">{footer}</View>
        </View>
      )}
    </View>
  );
}

function TextButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      className="min-h-11 justify-center px-2 active:opacity-60"
    >
      <Text variant="label" tone="glass">
        {label}
      </Text>
    </Pressable>
  );
}
