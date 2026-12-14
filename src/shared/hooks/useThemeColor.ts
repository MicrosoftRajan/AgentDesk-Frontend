import { colorValue } from "@agentdesk/design-tokens";

import { useTheme, type ColorToken } from "@/shared/theme";

/**
 * For props that need a color string (spinner, icon tint, SVG fill). Native only; web uses
 * useThemeColor.web.ts. Reads tokens.json directly, not the CSS variables (plan 68): NativeWind's
 * native compiler inlines and deletes every variable declared once, which is all the fixed tokens
 * (brand, onboarding, glass, hero), so a runtime lookup returned undefined and SVGs drew black.
 */
export function useThemeColor(token: ColorToken): string {
  return colorValue(token, useTheme().resolved);
}
