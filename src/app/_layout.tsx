import "../global.css";
// Phones: must run before any font or image asset loads. See the file.
import "@/shared/lib/asset-registry-fix";

import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";

import { hasLaunched, markLaunched } from "@/features/launch/launch-model";
import { LaunchScreen } from "@/features/launch/LaunchScreen";
import { AuthProvider, useAuth } from "@/shared/auth/AuthProvider";
import { ToastProvider } from "@/shared/components/ui/Toast";
import { LiveProvider } from "@/shared/live/LiveProvider";
import { ThemeProvider, useTheme } from "@/shared/theme";

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { status } = useAuth();
  const theme = useTheme();
  // Static files, one per weight: weight is chosen by family name (font-inter-semibold), never fontWeight.
  const [loaded, error] = useFonts({
    "Inter-Regular": require("@/assets/fonts/Inter-Regular.ttf"),
    "Inter-Medium": require("@/assets/fonts/Inter-Medium.ttf"),
    "Inter-SemiBold": require("@/assets/fonts/Inter-SemiBold.ttf"),
    "Inter-Bold": require("@/assets/fonts/Inter-Bold.ttf"),
    // Plan 65: @expo/vector-icons registers the icon font under the name its component asks for (works in Expo Go).
    ...MaterialCommunityIcons.font,
  });
  // The native splash (same blue) covers only the font load: the launch screen needs Inter.
  // A font error does not block startup.
  const fontsSettled = loaded || !!error;
  const ready = status !== "loading" && theme.ready;
  // Plan 61: the animated launch screen covers session restore and the theme, once per app start.
  const [launching, setLaunching] = useState(() => !hasLaunched());
  const finishLaunch = useCallback(() => {
    markLaunched();
    setLaunching(false);
  }, []);

  useEffect(() => {
    if (fontsSettled) SplashScreen.hideAsync();
  }, [fontsSettled]);

  if (!fontsSettled) return null;

  return (
    <>
      <StatusBar style={theme.resolved === "dark" ? "light" : "dark"} />
      {ready ? <Stack screenOptions={{ headerShown: false }} /> : null}
      {launching ? <LaunchScreen ready={ready} onDone={finishLaunch} /> : null}
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LiveProvider>
          <ToastProvider>
            <RootStack />
          </ToastProvider>
        </LiveProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
