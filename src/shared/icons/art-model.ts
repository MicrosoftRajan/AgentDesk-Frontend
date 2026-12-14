import type { IconName } from "./paths";

/* Plan 67: which icons have full-colour art, and when it is used. No image imports here, so Node
tests can load it; the files are in `art.ts`. */

/** Icon name → art file in `assets/icons/` (without `.png`). Names not listed keep the glyph. */
const artFor: Partial<Record<IconName, ArtKey>> = {
  overview: "dashboard",
  home: "home",
  doctor: "doctor",
  appointment: "appointment",
  "calendar-plus": "appointment",
  "calendar-check": "appointment",
  calendar: "calendar",
  "calendar-sync": "reschedule",
  "calendar-remove": "cancel",
  user: "profile",
  settings: "settings",
  records: "folder",
  prescription: "prescription",
  "bell-empty": "bell-empty",
  sun: "sun",
  moon: "moon",
  monitor: "monitor",
  mail: "envelope",
  lock: "password",
  eye: "eye",
  "eye-off": "eye-off",
};

/** Art whose dark fills would vanish on a dark ground, so it also has a `-dark` file. */
export const darkArtKeys = [
  "dashboard",
  "home",
  "profile",
  "prescription",
  "cancel",
  "envelope",
  "password",
  "eye",
  "eye-off",
] as const;

export type ArtKey =
  | (typeof darkArtKeys)[number]
  | "doctor"
  | "appointment"
  | "calendar"
  | "reschedule"
  | "settings"
  | "folder"
  | "bell-empty"
  | "sun"
  | "moon"
  | "monitor"
  | "email";

export type DarkArtKey = (typeof darkArtKeys)[number];

export type ArtChoice = {
  key: ArtKey;
  /** `theme` follows the app theme; `light` and `dark` are for surfaces that never change. */
  ground: "theme" | "light" | "dark";
};

/** The surface under each tone. A tone missing here carries meaning by colour (status) or sits on a
filled accent, so it keeps the one-colour glyph. */
const groundOf: Partial<Record<string, ArtChoice["ground"]>> = {
  default: "theme",
  secondary: "theme",
  tertiary: "theme",
  accent: "theme",
  light: "light",
  lightMuted: "light",
  lightTertiary: "light",
  lightAccent: "light",
  glass: "dark",
  glassMuted: "dark",
};

export function iconArt(name: IconName, tone: string): ArtChoice | null {
  const ground = groundOf[tone];
  const key = artFor[name];
  if (!ground || !key) return null;
  // The always-light tones are sign-in, sign-up and first-time setup, which have their own email icon.
  return { key: key === "envelope" && ground === "light" ? "email" : key, ground };
}

export function hasDarkArt(key: ArtKey): key is DarkArtKey {
  return (darkArtKeys as readonly string[]).includes(key);
}
