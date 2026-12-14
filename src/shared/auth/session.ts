/* The login session: the only personal data allowed on the device (AGENTS.md "Never").

Reads are synchronous everywhere in the app (API client, live socket), so the session lives in an
in-memory copy that is the source for every read.

- Web: the copy is backed by localStorage, read and written synchronously as before.
- iOS / Android (plan 46a): the copy is backed by expo-secure-store (Keychain / Keystore), so a
  cold start or the OS closing the app in the background no longer signs the user out. SecureStore
  is asynchronous, so AuthProvider awaits hydrateSession() once before it checks the session, and
  writes go through in order in the background.

Only {accessToken, refreshToken} is stored. Never patient data, commands or anything else. */
import { Platform } from "react-native";

const KEY = "agentdesk.session";

export type StoredSession = {
  accessToken: string;
  refreshToken: string;
};

type SecureStore = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

const isWeb = Platform.OS === "web";

/* Native only. SecureStore does not support web, so it is never loaded there. */
// eslint-disable-next-line @typescript-eslint/no-require-imports -- plan 77: a conditional require keeps SecureStore out of the web build.
const secure: SecureStore | null = isWeb ? null : (require("expo-secure-store") as SecureStore);

let cached: string | null = null;
let hydrated = isWeb;
let hydrating: Promise<void> | null = null;
/* Native writes run one after another, so a sign-in followed quickly by a sign-out ends cleared. */
let pending: Promise<void> = Promise.resolve();

function persist(value: string | null): void {
  if (!secure) return;
  pending = pending
    .then(() => (value === null ? secure.deleteItemAsync(KEY) : secure.setItemAsync(KEY, value)))
    .catch(() => {
      // Keychain refused the write: the session still works in memory until the app closes.
    });
}

function getRaw(): string | null {
  if (isWeb) return typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
  return cached;
}

function setRaw(value: string | null): void {
  if (isWeb) {
    if (typeof localStorage === "undefined") return;
    if (value === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, value);
    return;
  }
  cached = value;
  hydrated = true; // A write made before hydration wins over what was stored.
  persist(value);
}

/* Loads the stored session into memory once (native). Safe to call more than once; never throws. */
export function hydrateSession(): Promise<void> {
  if (hydrated || !secure) return Promise.resolve();
  hydrating ??= secure
    .getItemAsync(KEY)
    .then((value) => {
      if (!hydrated) cached = value;
    })
    .catch(() => {
      // Unreadable (for example after a device restore): start signed out.
    })
    .finally(() => {
      hydrated = true;
    });
  return hydrating;
}

export function readSession(): StoredSession | null {
  const raw = getRaw();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.accessToken !== "string" || typeof parsed.refreshToken !== "string") return null;
    if (!parsed.accessToken || !parsed.refreshToken) return null;
    return { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken };
  } catch {
    return null;
  }
}

export function writeSession(session: StoredSession): void {
  setRaw(JSON.stringify({ accessToken: session.accessToken, refreshToken: session.refreshToken }));
}

export function clearSession(): void {
  setRaw(null);
}
