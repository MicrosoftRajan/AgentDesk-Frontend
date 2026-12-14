import { authedRequest, query } from "@/shared/api/authed";

import type { AppointmentView, Pagination } from "../../patients/api/types";
import type { ServerCard, ServerCardStatus, ServerStatus } from "./ai-types";

export type { ServerCard, ServerCardStatus } from "./ai-types";

/* Approval cards (plan 70e §4, backend 70d-2 `/api/v1/ai/actions`). Always the real API: never the
sample store. The server decides who sees which card (admins: all; a receptionist: their own) and
who may decide it; these calls only carry ids and an optional note. Memory only. */

export type CardCounts = Record<ServerCardStatus, number>;

export type CardsPage = { actions: ServerCard[]; counts: CardCounts; pagination: Pagination };

export const CARDS_PAGE_SIZE = 50;

const enc = encodeURIComponent;

export function fetchAiStatus(): Promise<ServerStatus> {
  return authedRequest<ServerStatus>("/api/v1/ai/status");
}

export function listCards(q: { status?: ServerCardStatus; page?: number; pageSize?: number } = {}): Promise<CardsPage> {
  return authedRequest<CardsPage>(`/api/v1/ai/actions${query({ status: q.status, page: q.page ?? 1, pageSize: q.pageSize ?? CARDS_PAGE_SIZE })}`);
}

export function getCard(id: string): Promise<ServerCard> {
  return authedRequest<ServerCard>(`/api/v1/ai/actions/${enc(id)}`);
}

export function approveCard(id: string): Promise<{ action: ServerCard; appointment: AppointmentView }> {
  return authedRequest(`/api/v1/ai/actions/${enc(id)}/approve`, { method: "POST", body: {} });
}

export function rejectCard(id: string, note?: string): Promise<ServerCard> {
  return authedRequest<ServerCard>(`/api/v1/ai/actions/${enc(id)}/reject`, { method: "POST", body: note ? { note } : {} });
}
