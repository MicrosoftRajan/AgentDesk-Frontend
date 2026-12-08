import { demoClinic } from "@/features/patients/fixtures";
import { authedRequest } from "@/shared/api/authed";

/* A patient's favourite doctors (plan 54). Saved on the server (patient_favourite_doctors), so they
survive signing out and in; the app keeps them in memory only. The patient comes from the token.
In development demo mode they live in the demo clinic's memory instead, and are never sent anywhere. */

const BASE = "/api/v1/patients/me/favourite-doctors";

export async function listFavouriteDoctors(): Promise<string[]> {
  const demo = demoClinic();
  if (demo) return demo.listFavouriteDoctors();
  return (await authedRequest<{ doctorIds: string[] }>(BASE)).doctorIds;
}

/** Idempotent: adding a saved doctor again changes nothing. */
export async function addFavouriteDoctor(doctorId: string): Promise<void> {
  const demo = demoClinic();
  if (demo) return demo.addFavouriteDoctor(doctorId);
  await authedRequest<void>(`${BASE}/${encodeURIComponent(doctorId)}`, { method: "POST" });
}

/** Idempotent: removing a doctor who isn't saved changes nothing. */
export async function removeFavouriteDoctor(doctorId: string): Promise<void> {
  const demo = demoClinic();
  if (demo) return demo.removeFavouriteDoctor(doctorId);
  await authedRequest<void>(`${BASE}/${encodeURIComponent(doctorId)}`, { method: "DELETE" });
}
