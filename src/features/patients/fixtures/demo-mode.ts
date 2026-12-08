/* The one rule for demo data (plan 31): on only in a development build AND when the shell set
EXPO_PUBLIC_DEMO_DATA=1. Off by default; always off in production. No imports, so it is unit-tested. */
export function isDemoDataEnabled(env: { dev: unknown; flag: unknown }): boolean {
  return env.dev === true && env.flag === "1";
}
