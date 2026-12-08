/// <reference types="node" />
/* Staff appointment list filters (plan 35b). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_FILTERS,
  filtersToParams,
  parseFilters,
  rangeDates,
  toListQuery,
  withFilter,
} from "../src/features/staff/lib/appointment-filters.ts";

const DOC = "11111111-2222-4333-8444-555555555555";
const PAT = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("appointment filters from the URL", () => {
  it("defaults to today, all statuses, page 1", () => {
    assert.deepEqual(parseFilters({}), DEFAULT_FILTERS);
  });

  it("reads known values and drops anything malformed", () => {
    assert.deepEqual(parseFilters({ range: "past7", status: "cancelled", doctor: DOC, patient: PAT, page: "3" }), {
      range: "past7",
      from: null,
      to: null,
      status: "cancelled",
      doctorId: DOC,
      patientId: PAT,
      page: 3,
    });
    assert.deepEqual(
      parseFilters({ range: "forever", status: "checked_in", doctor: "1 OR 1=1", patient: "x", page: "-2" }),
      DEFAULT_FILTERS,
    );
    assert.equal(parseFilters({ page: "1.5" }).page, 1);
    assert.equal(parseFilters({ range: ["next7", "today"] }).range, "next7");
  });

  it("round-trips through URL params and leaves defaults out", () => {
    assert.deepEqual(filtersToParams(DEFAULT_FILTERS), {
      range: undefined,
      from: undefined,
      to: undefined,
      status: undefined,
      doctor: undefined,
      patient: undefined,
      page: undefined,
    });
    const f = { range: "next7", from: null, to: null, status: "scheduled", doctorId: DOC, patientId: null, page: 2 } as const;
    const params = filtersToParams(f);
    assert.deepEqual(parseFilters(params), f);
  });

  it("changing a filter goes back to page 1", () => {
    assert.equal(withFilter({ ...DEFAULT_FILTERS, page: 4 }, { status: "completed" }).page, 1);
  });
});

describe("date ranges (clinic dates)", () => {
  const today = "2026-12-31";
  it("upcoming ranges read soonest first, past ranges newest first, across a year end", () => {
    assert.deepEqual(rangeDates("today", today), { from: today, to: today, order: "asc" });
    assert.deepEqual(rangeDates("tomorrow", today), { from: "2027-01-01", to: "2027-01-01", order: "asc" });
    assert.deepEqual(rangeDates("next7", today), { from: today, to: "2027-01-06", order: "asc" });
    assert.deepEqual(rangeDates("upcoming", today), { from: today, order: "asc" });
    assert.deepEqual(rangeDates("past7", today), { from: "2026-12-24", to: "2026-12-30", order: "desc" });
    assert.deepEqual(rangeDates("past30", today), { from: "2026-12-01", to: "2026-12-30", order: "desc" });
  });

  it("builds the list request with only the set filters", () => {
    assert.deepEqual(toListQuery({ ...DEFAULT_FILTERS, doctorId: DOC, page: 2 }, "2026-12-03"), {
      from: "2026-12-03",
      to: "2026-12-03",
      order: "asc",
      status: undefined,
      doctorId: DOC,
      patientId: undefined,
      page: 2,
      pageSize: 20,
    });
  });
});

describe("custom date range (plan 35 D3)", () => {
  it("accepts a valid pair and round-trips it through the URL", () => {
    const f = parseFilters({ range: "custom", from: "2026-11-01", to: "2026-11-30" });
    assert.equal(f.range, "custom");
    assert.deepEqual(parseFilters(filtersToParams(f)), f);
  });

  it("falls back to today for a missing, reversed, impossible or too-long range", () => {
    for (const params of [
      { range: "custom" },
      { range: "custom", from: "2026-11-30", to: "2026-11-01" },
      { range: "custom", from: "2026-02-30", to: "2026-03-01" },
      { range: "custom", from: "2025-01-01", to: "2026-12-31" },
    ]) {
      const f = parseFilters(params);
      assert.equal(f.range, "today");
      assert.equal(f.from, null);
    }
  });

  it("reads a past range newest first and an upcoming one soonest first", () => {
    const today = "2026-12-03";
    assert.equal(rangeDates("custom", today, { from: "2026-11-01", to: "2026-11-30" }).order, "desc");
    assert.equal(rangeDates("custom", today, { from: "2026-12-01", to: "2026-12-20" }).order, "asc");
  });

  it("choosing a preset clears the custom dates", () => {
    const custom = parseFilters({ range: "custom", from: "2026-11-01", to: "2026-11-30" });
    const next = withFilter(custom, { range: "past7" });
    assert.equal(next.from, null);
    assert.equal(next.to, null);
  });
});
