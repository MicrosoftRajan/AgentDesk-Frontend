/// <reference types="node" />
/* Month calendar layout and day states (plan 54). Free times come from the server. Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  bookableMonths,
  dayLabel,
  dayState,
  daysInMonth,
  firstPick,
  isSelectable,
  monthGrid,
  monthTitle,
} from "../src/features/appointments/lib/calendar.ts";

describe("monthGrid", () => {
  it("starts weeks on Monday with blank leading cells", () => {
    // 1 December 2026 is a Tuesday.
    const weeks = monthGrid("2026-12");
    assert.deepEqual(weeks[0], [null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    assert.ok(weeks.every((w) => w.length === 7));
    assert.equal(weeks.flat().filter(Boolean).length, 31);
    assert.equal(weeks.at(-1)!.at(-1), null); // 31 Dec is a Thursday, so the week is padded
  });

  it("handles a month starting on Monday and February lengths", () => {
    assert.equal(monthGrid("2027-02")[0]![0], "2027-02-01"); // a Monday
    assert.equal(daysInMonth("2027-02"), 28);
    assert.equal(daysInMonth("2028-02"), 29);
  });
});

describe("bookableMonths and titles", () => {
  it("covers today's month through the month of today + 90 days", () => {
    assert.deepEqual(bookableMonths("2026-12-07"), ["2026-12", "2027-01", "2027-02", "2027-03"]);
    assert.deepEqual(bookableMonths("2026-11-24"), ["2026-11", "2026-12", "2027-01", "2027-02"]);
    assert.equal(monthTitle("2026-12"), "December 2026");
  });
});

describe("dayState", () => {
  const today = "2026-12-07";
  const counts = new Map([
    ["2026-12-07", 2],
    ["2026-12-08", 0],
  ]);

  it("disables past dates and dates beyond the 90-day window", () => {
    assert.equal(dayState("2026-12-06", today, counts), "past");
    assert.equal(dayState("2027-03-08", today, counts), "outside"); // today + 91
    assert.equal(isSelectable("past"), false);
    assert.equal(isSelectable("outside"), false);
  });

  it("marks full and free dates from the server's counts; unknown dates count as full", () => {
    assert.equal(dayState("2026-12-07", today, counts), "free");
    assert.equal(dayState("2026-12-08", today, counts), "full");
    assert.equal(dayState("2026-12-09", today, counts), "full");
    assert.equal(isSelectable("full"), false);
  });

  it("keeps dates selectable while the month is loading", () => {
    assert.equal(dayState("2026-12-09", today, null), "loading");
    assert.equal(isSelectable("loading"), true);
  });

  it("labels each cell for screen readers", () => {
    assert.equal(dayLabel("2026-12-14", "free", 3), "Monday 14 December, 3 free times");
    assert.equal(dayLabel("2026-12-14", "free", 1), "Monday 14 December, 1 free time");
    assert.equal(dayLabel("2026-12-14", "full"), "Monday 14 December, no free times");
    assert.equal(dayLabel("2026-12-06", "past"), "Sunday 6 December, past");
  });
});

describe("firstPick", () => {
  const today = "2026-12-07";
  it("keeps the selected date in its month, else the first free date, else the first open date", () => {
    assert.equal(firstPick("2026-12", today, "2026-12-10", null), "2026-12-10");
    assert.equal(firstPick("2027-01", today, "2026-12-10", new Map([["2027-01-05", 1]])), "2027-01-05");
    assert.equal(firstPick("2027-01", today, "2026-12-10", null), "2027-01-01");
  });
});
