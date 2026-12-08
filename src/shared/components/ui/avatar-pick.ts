/* Picks which built-in avatar picture a user gets when they have no photo (plan 24).

The choice comes from the user ID, so the same person always gets the same picture on every device
and after every sign-in. Nothing is stored and nothing leaves the device. No imports, so Node's test
runner can load this file directly. */

/* FNV-1a, 32-bit: a small, fast string hash that spreads similar IDs (like UUIDs) well. */
function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/* A number from 0 to count - 1, always the same for the same seed. */
export function defaultAvatarIndex(seed: string, count: number): number {
  if (!Number.isInteger(count) || count < 1) throw new RangeError("count must be a positive integer");
  return hash(seed.trim().toLowerCase()) % count;
}
