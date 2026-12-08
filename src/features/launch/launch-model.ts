/**
 * The launch screen's pure logic (plan 61). It leaves once startup is ready AND the entrance has
 * played, so a fast start never flickers and a slow one never shows a half-loaded app.
 */

/** Mark entrance plus the name and tagline rising in. Not a wait: work runs in parallel. */
export const ENTRANCE_MS = 700;
/** After this, the status line says it is taking longer. The screen still waits for ready. */
export const SLOW_AFTER_MS = 12_000;
/** The whole overlay fades out over this, after the shield has filled. */
export const EXIT_MS = 250;

/* Water filling the shield (plan 61, revision 2). Not a percentage: it rises quickly to FILL_ENTER,
creeps toward FILL_HOLD while startup works, and fills to the top only once startup is ready. */
export const FILL_ENTER = 0.5;
export const FILL_HOLD = 0.85;
export const FILL_ENTER_MS = 900;
export const FILL_CREEP_MS = 9_000;
export const FILL_FINISH_MS = 380;
/** One full horizontal travel of the wave. */
export const WAVE_MS = 2_200;

/** The shield's box on the 48-unit grid (`shield.bounds` in shared/brand/mark.ts). */
const WATER_LEFT = 8.2;
const WATER_RIGHT = 39.8;
const WATER_TOP = 7.6;
const WATER_BOTTOM = 41.2;
const WAVE_STEPS = 16;

/**
 * SVG path for the water inside the shield, in shield coordinates. `level` 0 is empty and 1 is
 * full (the crest clears the top); `phase` 0..1 slides the wave; `amplitude` is in grid units.
 * Runs on the UI thread on native, so it is a worklet with no closures.
 */
export function waterPath(level: number, phase: number, amplitude = 0.9, waves = 1.25): string {
  "worklet";
  const clamped = Math.min(1, Math.max(0, level));
  const height = WATER_BOTTOM - WATER_TOP;
  // At full, lift the surface past the top so the crest never leaves a dry sliver.
  const surface = WATER_BOTTOM - clamped * (height + amplitude * 2);
  const width = WATER_RIGHT - WATER_LEFT;
  let d = "";
  for (let i = 0; i <= WAVE_STEPS; i += 1) {
    const t = i / WAVE_STEPS;
    const x = WATER_LEFT + t * width;
    const y = surface + Math.sin((t * waves + phase) * Math.PI * 2) * amplitude;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)} `;
  }
  return `${d}L${WATER_RIGHT} ${WATER_BOTTOM + 1} L${WATER_LEFT} ${WATER_BOTTOM + 1} Z`;
}

export const LAUNCH_STATUS = "Preparing your workspace…";
export const LAUNCH_STATUS_SLOW = "Taking longer than usual…";
export const LAUNCH_TAGLINE = "Intelligent Healthcare. Simplified.";

export type LaunchPhase = "showing" | "leaving" | "done";

export type LaunchState = {
  phase: LaunchPhase;
  entered: boolean;
  ready: boolean;
  slow: boolean;
};

export type LaunchEvent = { type: "entered" } | { type: "ready" } | { type: "slow" } | { type: "left" };

export const initialLaunch: LaunchState = { phase: "showing", entered: false, ready: false, slow: false };

export function launchReducer(state: LaunchState, event: LaunchEvent): LaunchState {
  if (state.phase === "done") return state;
  switch (event.type) {
    case "entered":
    case "ready": {
      const next = { ...state, [event.type]: true };
      return next.entered && next.ready && next.phase === "showing" ? { ...next, phase: "leaving" } : next;
    }
    case "slow":
      return state.phase === "showing" && !state.ready ? { ...state, slow: true } : state;
    case "left":
      return state.phase === "leaving" ? { ...state, phase: "done" } : state;
  }
}

/** With reduced motion there is no entrance to wait for. */
export function entranceMs(reduceMotion: boolean): number {
  return reduceMotion ? 0 : ENTRANCE_MS;
}

/** Mark size in px: 22% of the short side, kept between 72 and 120 so phones and desktops match. */
export function launchMarkSize(width: number, height: number): number {
  const short = Math.min(width, height);
  return Math.round(Math.min(120, Math.max(72, short * 0.22)));
}

/** Web server render and first client render: no window size yet (LaunchScreen.web.tsx). */
export const LAUNCH_SSR_MARK = 96;

/* Once per app start: a remount (fast refresh, a provider reset) never shows it again. */
let launched = false;
export function hasLaunched(): boolean {
  return launched;
}
export function markLaunched(): void {
  launched = true;
}
/** Tests only. */
export function resetLaunched(): void {
  launched = false;
}
