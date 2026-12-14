/* Plan 70e: the plan 70d server's AI status and approval-card shapes, as the staff app reads them.
Types only, shared by the live assistant, the card API and the approval screens. */

export type ServerStatus = { available: boolean; cards?: boolean; languages: Array<"en" | "hi" | "hinglish"> };

export type ServerCardStatus = "pending" | "approved" | "rejected" | "expired";

/** GET /api/v1/ai/actions/:id (plan 70d-2). */
export type ServerCard = {
  id: string;
  action: "book" | "reschedule" | "cancel";
  status: ServerCardStatus;
  createdAt: string;
  expiresAt: string;
  requestedBy: { name: string; role: string };
  sentByMe: boolean;
  canDecide: boolean;
  doctor: { id: string; name: string; specialization: string } | null;
  patient: { id: string; name: string } | null;
  date: string;
  startTime: string;
  appointment: { id: string; date: string; startTime: string } | null;
  reason: string | null;
  decidedBy: { name: string } | null;
  decidedAt: string | null;
  decisionNote: string | null;
};

