/* Pure timing and geometry for the skeleton shimmer. No React and no imports, so it runs under
   `node --test`. Durations come from motion tokens, passed in by the caller. */

/** Band width as a fraction of the block it sweeps across. */
export const BAND_RATIO = 0.6;

/** One sweep (`splash × 2`, a slow calm pass), then a rest (`slow`) with the band off-screen. */
export function shimmerTiming(motion: { splash: number; slow: number }) {
  return { sweep: motion.splash * 2, pause: motion.slow };
}

/**
 * Horizontal offset of the band at `progress` (0 → 1) across a block `width` wide.
 * At 0 the band sits fully off the left edge; at 1 fully off the right edge.
 */
export function bandTranslate(progress: number, width: number): number {
  "worklet";
  const band = width * BAND_RATIO;
  return -band + progress * (width + band);
}
