import { authedRequest } from "@/shared/api/authed";

import type { StaffAppointmentView } from "./types";
import type { VisitTarget } from "../lib/visit-status";

/* Plan 39a: the doctor's only write. `PATCH /appointments/:id/status`, doctor role only. The server
checks that the visit is the doctor's own and that the move is allowed (start today, no-show after
the start time, complete after starting), records history, and publishes the live event. */
export async function setVisitStatus(id: string, status: VisitTarget): Promise<StaffAppointmentView> {
  return (
    await authedRequest<{ appointment: StaffAppointmentView }>(`/api/v1/appointments/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: { status },
    })
  ).appointment;
}
