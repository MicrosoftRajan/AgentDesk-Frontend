import type { ColorToken } from "@/shared/theme";

import { useThemeColor } from "./useThemeColor";

/** The concrete color value for display (e.g. a hex label). Null until known. */
export function useResolvedColor(token: ColorToken): string | null {
  return useThemeColor(token);
}
