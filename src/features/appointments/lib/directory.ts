// Relative (not "@/") so Node's test runner can import this file.
import type { DoctorView } from "../../patients/api/types";

/* Find Doctors grid and favourites rules (plan 54). Pure, so they are unit-tested. */

/** Narrowest card that still fits a centred name, specialty and the fee row. */
export const CARD_MIN_WIDTH = 156;
export const GRID_GAP = 12;
export const MAX_COLUMNS = 4;

/** Columns for the grid's own width (not the window's, so the sidebar and rail are already taken off).
 * Two cards on a 328pt phone content area, one below 324pt, up to four on desktop. */
export function directoryColumns(containerWidth: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) return 1;
  const fit = Math.floor((containerWidth + GRID_GAP) / (CARD_MIN_WIDTH + GRID_GAP));
  return Math.max(1, Math.min(MAX_COLUMNS, fit));
}

/** Rows of `columns` cards; the last row is padded by the screen with spacers, never stretched. */
export function chunkRows<T>(list: readonly T[], columns: number): T[][] {
  const size = Math.max(1, columns);
  const rows: T[][] = [];
  for (let i = 0; i < list.length; i += size) rows.push(list.slice(i, i + size));
  return rows;
}

/** The Favourites chip: only saved doctors, applied after the existing search and specialty filter. */
export function onlyFavourites(list: readonly DoctorView[], favourites: ReadonlySet<string>, on: boolean): DoctorView[] {
  return on ? list.filter((d) => favourites.has(d.id)) : [...list];
}

export function favouriteLabel(active: boolean): string {
  return active ? "Remove from favourites" : "Add to favourites";
}

export function experienceLabel(years: number): string {
  return years === 1 ? "1 yr" : `${years} yrs`;
}

/** What a screen reader says for a card: name, specialty, fee (the fee is formatted by the caller). */
export function doctorCardLabel(d: Pick<DoctorView, "fullName" | "specialization">, fee: string): string {
  return `${d.fullName}, ${d.specialization}, ${fee}`;
}

/* ---- Favourites state: optimistic toggle with rollback. ---- */

export type FavouritesState = {
  status: "loading" | "ready" | "error";
  ids: readonly string[];
  /** Doctors whose add or remove is on its way to the server; their heart is disabled meanwhile. */
  pending: readonly string[];
};

export type FavouritesAction =
  | { type: "loading" }
  | { type: "loaded"; ids: readonly string[] }
  | { type: "loadFailed" }
  /** The tap: flips the heart at once. */
  | { type: "toggle"; doctorId: string }
  | { type: "settled"; doctorId: string }
  /** The server refused or could not be reached: put the heart back. */
  | { type: "failed"; doctorId: string };

export const initialFavourites: FavouritesState = { status: "loading", ids: [], pending: [] };

const flip = (ids: readonly string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
const without = (ids: readonly string[], id: string) => ids.filter((x) => x !== id);

export function favouritesReducer(state: FavouritesState, action: FavouritesAction): FavouritesState {
  switch (action.type) {
    case "loading":
      return state.status === "ready" ? state : { ...state, status: "loading" };
    case "loaded":
      // A refetch never overrides a heart that is still on its way.
      return {
        status: "ready",
        ids: [...action.ids.filter((id) => !state.pending.includes(id)), ...state.ids.filter((id) => state.pending.includes(id))],
        pending: state.pending,
      };
    case "loadFailed":
      return state.status === "ready" ? state : { ...state, status: "error" };
    case "toggle":
      if (state.pending.includes(action.doctorId)) return state;
      return { ...state, ids: flip(state.ids, action.doctorId), pending: [...state.pending, action.doctorId] };
    case "settled":
      return { ...state, pending: without(state.pending, action.doctorId) };
    case "failed":
      if (!state.pending.includes(action.doctorId)) return state;
      return { ...state, ids: flip(state.ids, action.doctorId), pending: without(state.pending, action.doctorId) };
  }
}
