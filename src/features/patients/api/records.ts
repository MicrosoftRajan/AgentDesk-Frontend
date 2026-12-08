import { authedRequest, query } from "@/shared/api/authed";

import type { MedicalRecord, RecordMime, RecordType } from "../lib/records";
import type { Pagination } from "./types";

/* Plan 49c: the patient's own medical records (`/api/v1/medical-records`). Every check is on the
server too: who may see what, the file's real type, its size. Nothing is cached or stored on the
device; a picked file goes straight to the server and is dropped from memory. */

export type { MedicalRecord };
export type MyRecordsPage = { records: MedicalRecord[]; pagination: Pagination };

export type RecordDetails = {
  title: string;
  recordType: RecordType;
  recordDate: string | null;
  fileName: string;
  mimeType: RecordMime;
  sizeBytes: number;
};

export function listMyRecords(params: { page?: number; pageSize?: number } = {}): Promise<MyRecordsPage> {
  return authedRequest<MyRecordsPage>(`/api/v1/medical-records/mine${query({ page: params.page, pageSize: params.pageSize })}`);
}

/**
 * Two requests, so no title or file name ever travels in a URL: the details (a hidden pending
 * record), then the bytes. If the second step fails, the server removes the pending record later.
 */
export async function uploadRecord(details: RecordDetails, file: Blob): Promise<MedicalRecord> {
  const { record } = await authedRequest<{ record: { id: string } }>("/api/v1/medical-records", { method: "POST", body: details });
  const done = await authedRequest<{ record: MedicalRecord }>(`/api/v1/medical-records/${encodeURIComponent(record.id)}/file`, {
    method: "POST",
    file: { body: file, type: details.mimeType },
  });
  return done.record;
}

/** A link that works for a few minutes. Open it straight away; never store it. */
export function getRecordLink(id: string): Promise<{ url: string; expiresInSeconds: number }> {
  return authedRequest(`/api/v1/medical-records/${encodeURIComponent(id)}/file`);
}

export function deleteRecord(id: string): Promise<void> {
  return authedRequest<void>(`/api/v1/medical-records/${encodeURIComponent(id)}`, { method: "DELETE" });
}
