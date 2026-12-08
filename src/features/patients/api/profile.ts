import { authedRequest } from "@/shared/api/authed";
import { ApiError } from "@/shared/api/client";

/* The signed-in patient's own record (plan 28). Personal data: kept in memory only, never stored
on the device or logged. Bodies are strict on the server, so only these keys are ever sent. */

export type Gender = "male" | "female" | "other";

export type PatientView = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  dateOfBirth: string;
  gender: Gender;
  address: string | null;
  hasLogin: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PatientDetails = {
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: Gender;
  email: string | null;
  address: string | null;
};

/** PATCH body: only changed fields; `null` clears an optional one. */
export type PatientChanges = Partial<PatientDetails>;

/** The patient record, or null when this account has not set one up yet. */
export async function getOwnPatient(): Promise<PatientView | null> {
  try {
    return (await authedRequest<{ patient: PatientView }>("/api/v1/patients/me")).patient;
  } catch (error) {
    if (error instanceof ApiError && error.code === "PATIENT_NOT_FOUND") return null;
    throw error;
  }
}

export async function createOwnPatient(details: PatientDetails): Promise<PatientView> {
  const body: Record<string, string> = {
    fullName: details.fullName,
    phone: details.phone,
    dateOfBirth: details.dateOfBirth,
    gender: details.gender,
  };
  // Create rejects null for the optional fields; leave them out instead.
  if (details.email) body.email = details.email;
  if (details.address) body.address = details.address;
  return (await authedRequest<{ patient: PatientView }>("/api/v1/patients", { method: "POST", body })).patient;
}

export async function updateOwnPatient(changes: PatientChanges): Promise<PatientView> {
  return (await authedRequest<{ patient: PatientView }>("/api/v1/patients/me", { method: "PATCH", body: changes }))
    .patient;
}
