import { Stack } from "expo-router";

import { useThemeColor } from "@/shared/hooks/useThemeColor";
import { isTabRoute } from "@/shared/lib/workspace-routes";

import type { WorkspaceOutletProps } from "./types";

/**
 * Plan 68, phase 3. Where a workspace's screens appear, inside its shell. Phones only: a native stack,
 * so details slide in, iOS can swipe back, and lists keep their scroll position. Tabs fade instead of
 * sliding. The website uses WorkspaceOutlet.web.tsx.
 */
export function WorkspaceOutlet({ ground, home, tabs }: WorkspaceOutletProps) {
  const backgroundColor = useThemeColor(ground);
  return (
    <Stack
      screenOptions={({ route }) => ({
        headerShown: false,
        contentStyle: { backgroundColor },
        animation: isTabRoute(route.name, home, tabs) ? "fade" : "default",
      })}
    />
  );
}
