import "@agentdesk/design-tokens/tokens.web.css";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import {
  isThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ThemeName,
  type ThemePreference,
} from "@agentdesk/design-tokens";

import { ThemeContext, useTheme } from "./ThemeContext";

export { useTheme };

/*
 * Web. tokens.web.css maps `<html data-theme="light|dark">` to the token values, and with no
 * attribute the `prefers-color-scheme` rules apply (System). +html.tsx sets the attribute
 * before first paint; this provider keeps it in sync after hydration.
 */
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readStored(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Server render and first client render agree on "system"; the stored value loads after mount.
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [system, setSystem] = useState<ThemeName>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- plan 77 Q1: read after mount on purpose, so the server HTML and the first client render match (+html.tsx paints the theme first).
    setPreferenceState(readStored());
    const query = matchMedia(DARK_QUERY);
    const sync = () => setSystem(query.matches ? "dark" : "light");
    sync();
    setReady(true);
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    if (preference === "system") delete root.dataset.theme;
    else root.dataset.theme = preference;
  }, [preference, ready]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      if (next === "system") localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked (private mode): the choice still applies for this visit.
    }
  }, []);

  const value = useMemo(
    () => ({ preference, resolved: resolveTheme(preference, system), setPreference, ready }),
    [preference, system, setPreference, ready],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
