/*
 * The slide-to-start bar's maths. Pure worklets, shared by the gesture (UI thread) and `npm test`.
 */

/** How far along the track the knob must be let go for the slide to count. */
export const SLIDE_THRESHOLD = 0.85;

/** Distance the knob can travel inside a bar of `barWidth`, with `inset` padding on each side. */
export function slideTrack(barWidth: number, knob: number, inset: number) {
  "worklet";
  return Math.max(0, barWidth - knob - inset * 2);
}

/** Knob offset for a drag of `translation`, kept on the track. */
export function slideOffset(translation: number, track: number) {
  "worklet";
  return Math.min(track, Math.max(0, translation));
}

/** 0 at the start of the track, 1 at the check. */
export function slideProgress(offset: number, track: number) {
  "worklet";
  return track > 0 ? Math.min(1, Math.max(0, offset / track)) : 0;
}

/** Whether letting go at this progress finishes the slide (otherwise the knob springs back). */
export function slideCompletes(progress: number) {
  "worklet";
  return progress >= SLIDE_THRESHOLD;
}
