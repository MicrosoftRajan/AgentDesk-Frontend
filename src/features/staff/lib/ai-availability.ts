/* Plan 70e (Q4): whether the live assistant and approval cards show. Pure, so node tests can import it.
Both the app switch (EXPO_PUBLIC_AI_ASSISTANT=1) and the server's GET /ai/status must agree, and
doctors never get either. Demo mode is decided separately, by the literal demo guard. */

export type AiAvailability = { assistant: boolean; cards: boolean };

export const AI_OFF: AiAvailability = { assistant: false, cards: false };

export function aiAvailability(input: { switchOn: boolean; role: string; status: { available: boolean; cards?: boolean } | null }): AiAvailability {
  if (!input.switchOn || input.status === null || (input.role !== "admin" && input.role !== "receptionist")) return AI_OFF;
  return { assistant: input.status.available === true, cards: input.status.cards === true };
}

