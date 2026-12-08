/* Plan 48c: "you have unsaved changes" for in-app navigation. Pure, no React, unit-tested.

One screen at a time may hold the guard (the visit screen, while a prescription or notes draft is
unsaved). Shell navigation (sidebar, bottom tabs, profile menu) goes through guardedNavigate: if a
guard is set, it decides. It may block, show its own confirm, and call `proceed` if the user chooses
to leave. Back gestures and browser unload are handled separately by usePreventRemove. */

/** Returns true when it blocked the navigation (and will call `proceed` itself if the user confirms). */
export type LeaveGuard = (proceed: () => void) => boolean;

let current: LeaveGuard | null = null;

/** Sets the guard; the returned function clears it, but only if it is still the current one. */
export function setLeaveGuard(guard: LeaveGuard): () => void {
  current = guard;
  return () => {
    if (current === guard) current = null;
  };
}

/** Runs `go` now, unless a guard blocks it. */
export function guardedNavigate(go: () => void): void {
  const guard = current;
  if (guard && guard(go)) return;
  go();
}

export function hasLeaveGuard(): boolean {
  return current !== null;
}
