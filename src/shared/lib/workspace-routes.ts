/* Plan 68, phase 3. Pure helpers for phone navigation inside a workspace (unit-tested). */

/** The workspace home a path belongs to: "/patient" or "/staff/<role>". */
export function workspaceHome(href: string): string | null {
  return /^\/(?:patient|staff\/[a-z]+)(?=[/?]|$)/.exec(href)?.[0] ?? null;
}

/** True when a screen in a workspace's stack ("index", "doctors/index", "records") is one of its nav destinations. */
export function isTabRoute(routeName: string, home: string, hrefs: readonly string[]): boolean {
  const path = routeName.replace(/(?:^|\/)index$/, "");
  return hrefs.includes(path ? `${home}/${path}` : home);
}
