import { createContext, useContext } from "react";

import type { ThemeName, ThemePreference } from "@agentdesk/design-tokens";

export type ThemeContextValue = {
  /** What the user picked. "system" until they choose. */
  preference: ThemePreference;
  /** What is drawn right now. */
  resolved: ThemeName;
  setPreference: (preference: ThemePreference) => void;
  /** False until the saved preference has been read, so the splash can wait for it. */
  ready: boolean;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside <ThemeProvider>");
  return value;
}
