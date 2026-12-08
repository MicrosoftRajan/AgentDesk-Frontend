/// <reference types="node" />
/* Date-range picker maths (plan 35 D3). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { addMonths, daysBetween, isIsoDate, isValidRange, monthGrid, pickDay } from "../src/features/staff/lib/calendar.ts";

describe("calendar", () => {
  it("accepts only real YYYY-MM-DD dates", () => {
    assert.equal(isIsoDate("2028-02-29"), true);
    assert.equal(isIsoDate("2026-02-29"), false);
    assert.equal(isIsoDate("2026-13-01"), false);
    assert.equal(isIsoDate("2026-1-01"), false);
    assert.equal(isIsoDate(undefined), false);
  });

  it("limits a range to the server's 366 days", () => {
    assert.equal(daysBetween("2026-01-01", "2027-01-02"), 366);
    assert.equal(isValidRange("2026-01-01", "2027-01-02"), true);
    assert.equal(isValidRange("2026-01-01", "2027-01-03"), false);
    assert.equal(isValidRange("2026-05-02", "2026-05-01"), false);
  });

  it("lays a month out in Sunday-first weeks", () => {
    // 1 Dec 2026 is a Tuesday.
    const weeks = monthGrid({ year: 2026, month: 12 });
    assert.deepEqual(weeks[0], [null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    assert.equal(weeks.flat().filter(Boolean).length, 31);
    assert.ok(weeks.every((w) => w.length === 7));
  });

  it("moves across year ends", () => {
    assert.deepEqual(addMonths({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
    assert.deepEqual(addMonths({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 });
  });

  it("picks a range by taps in either order, and starts over on a third tap or a too-long range", () => {
    let r = pickDay({ from: null, to: null }, "2026-12-10");
    assert.deepEqual(r, { from: "2026-12-10", to: null });
    r = pickDay(r, "2026-12-03");
    assert.deepEqual(r, { from: "2026-12-03", to: "2026-12-10" });
    assert.deepEqual(pickDay(r, "2026-12-20"), { from: "2026-12-20", to: null });
    assert.deepEqual(pickDay({ from: "2025-01-01", to: null }, "2026-12-01"), { from: "2026-12-01", to: null });
  });
});
