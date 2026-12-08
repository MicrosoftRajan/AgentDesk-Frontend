import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Appearance, useColorScheme } from "react-native";
import { colorScheme } from "react-native-css";

import {
  isThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@agentdesk/design-tokens";

import { ThemeContext, useTheme } from "./ThemeContext";

export { useTheme };

/*
 * Native. Two things must agree: React Native's Appearance (native controls, keyboard, alerts,
 * useColorScheme) and react-native-css's colorScheme (which `prefers-color-scheme` rules the
 * compiled tokens follow). react-native-css treats `null` as "light", not "system", so System
 * passes the concrete device value in, and an explicit choice is re-applied after system changes.
 */
function apply(preference: ThemePreference) {
  Appearance.setColorScheme(preference === "system" ? "unspecified" : preference);
  const system = Appearance.getColorScheme();
  colorScheme.set(resolveTheme(preference, system === "dark" ? "dark" : "light"));
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [ready, setReady] = useState(false);
  const current = useColorScheme();

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (!cancelled && isThemePreference(stored)) setPreferenceState(stored);
      })
      .catch(() => undefined) // unreadable storage: follow the system
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    apply(preference);
    // react-native-css's own listener copies every system change into colorScheme; ours runs after it.
    const sub = Appearance.addChangeListener(() => {
      if (preference !== "system") colorScheme.set(preference);
      else colorScheme.set(Appearance.getColorScheme() === "dark" ? "dark" : "light");
    });
    return () => sub.remove();
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const value = useMemo(
    () => ({
      preference,
      resolved: resolveTheme(preference, current === "dark" ? "dark" : "light"),
      setPreference,
      ready,
    }),
    [preference, current, setPreference, ready],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
