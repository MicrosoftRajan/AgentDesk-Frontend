/* Plan 70e (shared since 70g): the plan 70d server's conversation shapes, as the app reads them.
Types only. Staff and patients talk to the same /api/v1/ai/conversations routes; what differs is
what a draft's button does (staff: an approval card; patient: the appointment API's confirm step). */
import type { Language, ViewKind } from "../view-model.ts";

export type ServerChoice = { handle: string; label: string };

export type ServerDraft = {
  action: "book" | "reschedule" | "cancel";
  doctor: { id: string; name: string; specialization: string };
  /** Book and reschedule: the time asked for. Cancel: the visit's time. */
  date: string;
  startTime: string;
  /** Staff only: a patient's own draft names no patient (plan 70g). */
  patient?: { id: string; name: string };
  appointmentId?: string;
  /** Staff only, and only while the conversation is at its draft step. Single use, never stored. */
  draftToken?: string;
};

/** Every word in it was built by the server from templates; the app shows it as is. */
export type ServerReply = {
  kind: "answer" | "question" | "draft" | "refused" | "error";
  language: Language;
  message: string;
  choices?: ServerChoice[];
  draft?: ServerDraft;
};

export type ServerConversation = { id: string; version: number; step: string; expiresAt: string };

export type MessageBody = { clientMessageId: string; version: number } & ({ text: string } | { choice: { handle: string } });

/** The conversation calls every live session makes. Injected, so tests can drive a session without a server. */
export type ConversationApi = {
  create(): Promise<ServerConversation>;
  get(id: string): Promise<ServerConversation & { reply: ServerReply | null }>;
  send(id: string, body: MessageBody): Promise<{ reply: ServerReply; version: number }>;
  end(id: string): Promise<void>;
};

/** Staff: the draft becomes a pending approval card (plan 70d-2). */
export type CardSubmit = {
  kind: "card";
  createCard(body: { draftToken: string; reason?: string }): Promise<{ id: string; action: ViewKind }>;
  /** Which fixed line confirms the card was sent (admins and receptionists read different ones). */
  submittedKey: "submittedAdmin" | "submittedReceptionist";
};

/** Patient (plan 70g): the draft opens the appointment API's own confirm step; afterwards the server
matches the saved visit to the draft and answers (POST /ai/conversations/:id/committed). */
export type ConfirmSubmit = {
  kind: "confirm";
  committed(id: string, body: { version: number; appointmentId: string }): Promise<{ reply: ServerReply; version: number }>;
};

/** What a failed call throws (ApiError from the shared client), read by shape. */
export type ApiFailure = { status: number; code: string; message: string };

export function isApiFailure(error: unknown): error is ApiFailure {
  return typeof error === "object" && error !== null && typeof (error as ApiFailure).status === "number" && typeof (error as ApiFailure).code === "string";
}
