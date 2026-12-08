import type { ColorToken } from "@/shared/theme";

export function useThemeColor(token: ColorToken): string {
  return `var(--color-${token})`;
}
