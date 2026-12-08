import { Badge, type BadgeTone } from "@/shared/components/ui";

import type { AppointmentStatus } from "../api/types";
import { STATUS_LABELS } from "../lib/dashboard";

/** The real appointment statuses (backend enum, incl. plan 39a `in_consultation`). No others are invented. */
export const STATUS_TONES: Record<AppointmentStatus, BadgeTone> = {
  scheduled: "accent",
  in_consultation: "info",
  completed: "success",
  no_show: "warning",
  cancelled: "danger",
  rescheduled: "neutral",
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <Badge label={STATUS_LABELS[status]} tone={STATUS_TONES[status]} />;
}
