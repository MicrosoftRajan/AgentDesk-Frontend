import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { useAuth } from "@/shared/auth/AuthProvider";
import { workspacePath } from "@/shared/auth/workspace";
import { getOnboarded } from "@/shared/onboarding/seen";

import { OnboardingContainer } from "./OnboardingContainer";

/**
 * The app's first route. Signed in → own workspace. Signed out and already onboarded on this
 * device → sign-in. Otherwise the blue onboarding. The flag is read before anything is shown,
 * so returning visitors never see the onboarding flash.
 */
export function OnboardingScreen() {
  const { status, user } = useAuth();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void getOnboarded().then((seen) => {
      if (live) setOnboarded(seen);
    });
    return () => {
      live = false;
    };
  }, []);

  if (status === "signedIn" && user) return <Redirect href={workspacePath(user.role)} />;
  if (status === "loading" || onboarded === null) return <View className="flex-1 bg-onboard-mid" />;
  if (onboarded) return <Redirect href="/sign-in" />;
  return <OnboardingContainer />;
}
