import type { ReactNode } from "react";
import { View } from "react-native";

/* Website: no on-screen keyboard to avoid, so these are the same plain views as before plan 68.
Phones use KeyboardArea.tsx. */

export function KeyboardArea({ children }: { children: ReactNode }) {
  return <View className="flex-1">{children}</View>;
}

export function KeyboardOverlay({ children, className }: { children: ReactNode; className: string }) {
  return <View className={className}>{children}</View>;
}

export const keyboardScroll = {};

export const dialogFit = undefined;

export function useSheetKeyboardScroll() {
  return undefined;
}
