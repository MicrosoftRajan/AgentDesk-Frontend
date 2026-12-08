/* The one rule for staff sample data (plan 36a): on only in a development build AND when the shell
set EXPO_PUBLIC_DEMO_DATA=1. Always off in production. It is the same rule as the patient demo
mode, kept as a separate copy so the staff module never imports patient fixtures. No imports. */
export function isStaffDemoEnabled(env: { dev: unknown; flag: unknown }): boolean {
  return env.dev === true && env.flag === "1";
}
