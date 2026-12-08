/// <reference types="node" />
/* Find Doctors grid, favourites filter and optimistic favourites state (plan 54). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { DoctorView } from "../src/features/patients/api/types.ts";
import { filterDoctors } from "../src/features/appointments/lib/booking.ts";
import {
  chunkRows,
  directoryColumns,
  doctorCardLabel,
  experienceLabel,
  favouriteLabel,
  favouritesReducer,
  initialFavourites,
  onlyFavourites,
  type FavouritesState,
} from "../src/features/appointments/lib/directory.ts";

const doctor = (over: Partial<DoctorView>): DoctorView => ({
  id: "d1",
  fullName: "Anita Rao",
  specialization: "Cardiology",
  qualification: "MBBS, MD",
  experienceYears: 12,
  consultationFee: 800,
  isActive: true,
  avatarUrl: null,
  ...over,
});

describe("directoryColumns", () => {
  it("fits columns to the grid's own width, between one and four", () => {
    assert.equal(directoryColumns(300), 1); // narrow phone
    assert.equal(directoryColumns(323), 1);
    assert.equal(directoryColumns(324), 2); // two 156pt cards + 12pt gap
    assert.equal(directoryColumns(328), 2); // common phone content width
    assert.equal(directoryColumns(700), 4); // tablet
    assert.equal(directoryColumns(500), 3);
    assert.equal(directoryColumns(1000), 4);
    assert.equal(directoryColumns(1400), 4); // never more than four
  });

  it("falls back to one column before the width is known", () => {
    assert.equal(directoryColumns(0), 1);
    assert.equal(directoryColumns(Number.NaN), 1);
  });

  it("chunks rows without stretching the last one", () => {
    assert.deepEqual(chunkRows([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
    assert.deepEqual(chunkRows([1, 2], 0), [[1], [2]]);
    assert.deepEqual(chunkRows([], 3), []);
  });
});

describe("favourites filter and labels", () => {
  const list = [doctor({ id: "a", fullName: "Anita Rao" }), doctor({ id: "b", fullName: "Bharat Kumar", specialization: "Dermatology" })];

  it("keeps only saved doctors when the chip is on, everyone when off", () => {
    const saved = new Set(["b"]);
    assert.deepEqual(onlyFavourites(list, saved, true).map((d) => d.id), ["b"]);
    assert.deepEqual(onlyFavourites(list, saved, false).map((d) => d.id), ["a", "b"]);
  });

  it("combines with the unchanged search and specialty filter", () => {
    const saved = new Set(["a", "b"]);
    assert.deepEqual(onlyFavourites(filterDoctors(list, "derm", null), saved, true).map((d) => d.id), ["b"]);
    assert.deepEqual(onlyFavourites(filterDoctors(list, "", "Cardiology"), new Set(["b"]), true), []);
  });

  it("names the heart by what a tap will do", () => {
    assert.equal(favouriteLabel(false), "Add to favourites");
    assert.equal(favouriteLabel(true), "Remove from favourites");
  });

  it("reads a card as name, specialty, fee, and writes experience briefly", () => {
    assert.equal(doctorCardLabel(list[0]!, "₹800"), "Anita Rao, Cardiology, ₹800");
    assert.equal(experienceLabel(1), "1 yr");
    assert.equal(experienceLabel(12), "12 yrs");
  });
});

describe("favouritesReducer", () => {
  const ready = (ids: string[], pending: string[] = []): FavouritesState => ({ status: "ready", ids, pending });

  it("loads, then flips a heart at once and marks it pending", () => {
    let s = favouritesReducer(initialFavourites, { type: "loaded", ids: ["a"] });
    assert.deepEqual(s, ready(["a"]));
    s = favouritesReducer(s, { type: "toggle", doctorId: "b" });
    assert.deepEqual(s, ready(["a", "b"], ["b"]));
    s = favouritesReducer(s, { type: "settled", doctorId: "b" });
    assert.deepEqual(s, ready(["a", "b"]));
  });

  it("removes optimistically and rolls back when the server fails", () => {
    let s = favouritesReducer(ready(["a"]), { type: "toggle", doctorId: "a" });
    assert.deepEqual(s.ids, []);
    s = favouritesReducer(s, { type: "failed", doctorId: "a" });
    assert.deepEqual(s, ready(["a"]));
  });

  it("ignores a second tap while the first is still pending (no double requests)", () => {
    const s = favouritesReducer(ready(["a"], ["a"]), { type: "toggle", doctorId: "a" });
    assert.deepEqual(s, ready(["a"], ["a"]));
  });

  it("a refetch never overrides a pending heart", () => {
    const s = favouritesReducer(ready(["a", "b"], ["b"]), { type: "loaded", ids: ["a"] });
    assert.deepEqual(new Set(s.ids), new Set(["a", "b"]));
  });

  it("a failed background refetch keeps what's on screen", () => {
    assert.deepEqual(favouritesReducer(ready(["a"]), { type: "loadFailed" }), ready(["a"]));
    assert.equal(favouritesReducer(initialFavourites, { type: "loadFailed" }).status, "error");
  });
});
