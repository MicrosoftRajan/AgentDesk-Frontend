/**
 * AgentDesk shield on a 48-unit tile (plan 57). A peaked cap over a body split in two: the gaps
 * leave a medical cross in negative space, the cap and legs read as an "A", and one node marks the
 * assistant. Same geometry as `assets/brand/generate.mjs` (gap 1.8); `test/brand-mark.test.ts`
 * fails if the two drift.
 */
export const TILE = 48;
export const TILE_RADIUS = 14;

export const shield = {
  cap: "M9 13.4 Q18 13.4 22.4 9.7 Q24 8.4 25.6 9.7 Q30 13.4 39 13.4 L39 18.3 Q30.4 19.2 25.8 16.3 L25.8 12.34 L22.2 12.34 L22.2 16.3 Q17.6 19.2 9 18.3 Z",
  left: "M9.3 21.9 L16.6 22.4 C17.6 27.4 19.6 31 22.2 33.4 L22.2 40.4 C15.8 37 10.4 30.4 9.3 21.9 Z",
  right: "M25.8 19.9 Q30.4 22.8 38.7 21.9 C37.6 30.4 32.2 37 25.8 40.4 Z",
  node: { cx: 24, cy: 18.1, r: 1.08 },
  /** Corner softening: a same-colour stroke with round joins. */
  round: 0.8,
  /** Tight box around the shield, for crops such as the watermark. */
  bounds: { x: 8.2, y: 7.6, w: 31.6, h: 33.6 },
} as const;

export const shieldPaths = [shield.cap, shield.left, shield.right] as const;

/** Places the shield on the tile at about half its width, the visual weight of the v1.0 "A". */
export const SHIELD_ON_TILE = "translate(24 24) scale(0.82) translate(-24 -24.4)";
