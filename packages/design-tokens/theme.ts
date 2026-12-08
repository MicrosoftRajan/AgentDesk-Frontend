/* Theme helpers with no token data, so Node tests can import them without a JSON loader. */

export type ThemeName = "light" | "dark";
export type ThemePreference = ThemeName | "system";

export const THEME_PREFERENCES = ["system", "light", "dark"] as const satisfies readonly ThemePreference[];

/** Storage key for the saved preference (web localStorage and native AsyncStorage). */
export const THEME_STORAGE_KEY = "agentdesk.theme";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

/** The theme to draw: an explicit choice wins, otherwise follow the device (light when unknown). */
export function resolveTheme(preference: ThemePreference, system: ThemeName | null | undefined): ThemeName {
  if (preference === "system") return system === "dark" ? "dark" : "light";
  return preference;
}

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(h.slice(i, i + 2), 16)));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG 2 contrast ratio between two opaque #RRGGBB colors. */
export function contrastRatio(foreground: string, background: string) {
  const [a, b] = [luminance(foreground), luminance(background)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
