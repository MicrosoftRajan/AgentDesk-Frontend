import { Badge, type BadgeTone } from "@/shared/components/ui";

import type { RequestStatus } from "../../demo/types";
import { REQUEST_STATUS_LABELS } from "../../lib/approvals";

const TONES: Record<RequestStatus, BadgeTone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  expired: "neutral",
};

/** The status of an approval request (plan 36b). Separate from appointment statuses. */
export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return <Badge label={REQUEST_STATUS_LABELS[status]} tone={TONES[status]} />;
}
