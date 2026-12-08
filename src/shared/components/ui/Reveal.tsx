import type { ReactNode } from "react";
import { View } from "react-native";

export function Reveal({ children }: { children: ReactNode }) {
  return <View className="min-h-0 flex-1">{children}</View>;
}
