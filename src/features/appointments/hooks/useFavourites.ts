import { useCallback, useEffect, useReducer, useRef } from "react";

import { usePullTarget } from "@/shared/hooks/usePullToRefresh";
import { useScreenReturn } from "@/shared/hooks/useScreenReturn";
import { useLiveEvent } from "@/shared/live/LiveProvider";

import { addFavouriteDoctor, listFavouriteDoctors, removeFavouriteDoctor } from "@/features/patients/api/favourites";

import { favouritesReducer, initialFavourites } from "../lib/directory";

export type FavouriteDoctors = {
  status: "loading" | "ready" | "error";
  ids: ReadonlySet<string>;
  pending: ReadonlySet<string>;
  /** Flips the heart at once, then saves. On failure the heart goes back and `onError` runs. */
  toggle: (doctorId: string) => void;
};

/**
 * The signed-in patient's favourite doctors, saved on the server (plan 54). Memory only: nothing is
 * stored on the device. Refetches when another device changes them (favourites.changed) and after
 * the live socket reconnects.
 */
export function useFavouriteDoctors(onError: () => void): FavouriteDoctors {
  const [state, dispatch] = useReducer(favouritesReducer, initialFavourites);
  const stateRef = useRef(state);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    stateRef.current = state;
    onErrorRef.current = onError;
  });

  const run = useRef(0);
  const load = useCallback(() => {
    const id = ++run.current;
    dispatch({ type: "loading" });
    listFavouriteDoctors().then(
      (ids) => {
        if (id === run.current) dispatch({ type: "loaded", ids });
      },
      () => {
        if (id === run.current) dispatch({ type: "loadFailed" });
      },
    );
  }, []);

  useEffect(load, [load]);
  useLiveEvent("favourites.changed", load);
  useLiveEvent("connected", load);
  // Phones: catch up when the user comes back to this screen (plan 68).
  useScreenReturn(load);
  usePullTarget(load);

  const toggle = useCallback((doctorId: string) => {
    const current = stateRef.current;
    if (current.status !== "ready" || current.pending.includes(doctorId)) return;
    const adding = !current.ids.includes(doctorId);
    dispatch({ type: "toggle", doctorId });
    (adding ? addFavouriteDoctor(doctorId) : removeFavouriteDoctor(doctorId)).then(
      () => dispatch({ type: "settled", doctorId }),
      () => {
        dispatch({ type: "failed", doctorId });
        onErrorRef.current();
      },
    );
  }, []);

  return { status: state.status, ids: new Set(state.ids), pending: new Set(state.pending), toggle };
}
