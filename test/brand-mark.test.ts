/// <reference types="node" />
/* Brand mark (plan 57). The in-app shield in `src/shared/brand/mark.ts` must stay identical to the
plan 56 master `assets/brand/symbol.svg`, which `assets/brand/generate.mjs` writes. Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { shield, shieldPaths } from "../src/shared/brand/mark.ts";

const svg = readFileSync(join(import.meta.dirname, "..", "assets", "brand", "symbol.svg"), "utf8");
const masterPaths = [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);

describe("brand mark", () => {
  it("uses exactly the master symbol's three shield paths, in order", () => {
    assert.deepEqual([...shieldPaths], masterPaths);
  });

  it("places the node where the master does", () => {
    const m = svg.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);
    assert.ok(m, "master symbol has a node circle");
    assert.deepEqual(shield.node, { cx: Number(m[1]), cy: Number(m[2]), r: Number(m[3]) });
  });

  it("softens corners with the master's stroke width", () => {
    assert.match(svg, new RegExp(`stroke-width="${shield.round}"`));
  });
});
