import { router, type Href } from "expo-router";

import { workspaceHome } from "./workspace-routes";

/* Plan 68, phase 3. Phones only; the website uses navigate.web.ts. Phones keep earlier screens open
in a native stack, so these say what happens to the screens underneath. */

/** Opens a tab. The stack becomes [home, tab], so Back goes to the workspace home, then leaves the app. */
export function openTab(href: Href): void {
  const home = workspaceHome(String(href));
  if (!home) return router.push(href);
  // Both calls are handled together, so the user sees one transition.
  router.dismissTo(home as Href);
  if (href !== home) router.push(href);
}

/** Goes back to an earlier screen, closing the ones above it. Opens it in place of this one if it isn't there. */
export function returnTo(href: Href): void {
  router.dismissTo(href);
}

/** Changes this screen's own filters. The screen stays as it is: no transition, and it keeps its scroll position. */
export function updateFilters(href: Href): void {
  router.navigate(href);
}
