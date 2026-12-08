import { useUnstableNativeVariable } from "nativewind";

import type { ColorToken } from "@/shared/theme";

// The package's root typings describe the web build (no arguments); native takes a variable name.
const useNativeVariable = useUnstableNativeVariable as unknown as (name: string) => unknown;

/** For props that need a color string (spinner, icon tint). Values come from global.css. */
export function useThemeColor(token: ColorToken): string {
  return useNativeVariable(`--color-${token}`) as string;
}
