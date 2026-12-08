import type { AppointmentStatus, AppointmentView } from "../api/types";

export type ActivityKind = "booked" | "rescheduled" | "cancelled" | "completed" | "missed";

export type ActivityItem = {
  id: string;
  appointmentId: string;
  kind: ActivityKind;
  title: string;
  doctorName: string;
  date: string;
  startTime: string;
  status: AppointmentStatus;
};

const TITLES: Record<ActivityKind, string> = {
  booked: "Appointment booked",
  rescheduled: "Appointment rescheduled",
  cancelled: "Appointment cancelled",
  completed: "Visit completed",
  missed: "Visit missed",
};

/** What an appointment row says happened. The API has no change timestamps, so this describes state. */
export function activityKind(appointment: Pick<AppointmentView, "status" | "rescheduledFrom">): ActivityKind {
  switch (appointment.status) {
    case "cancelled":
      return "cancelled";
    case "completed":
      return "completed";
    case "no_show":
      return "missed";
    // "rescheduled" marks the old row that a newer one replaced.
    case "rescheduled":
      return "rescheduled";
    default:
      return appointment.rescheduledFrom ? "rescheduled" : "booked";
  }
}

/**
 * One item per change. A reschedule leaves two rows — the old one (status "rescheduled") and the
 * new one (rescheduledFrom set) — so the old row is dropped when its replacement is in the list.
 */
export function toActivity(appointments: readonly AppointmentView[]): ActivityItem[] {
  const replaced = new Set(appointments.map((a) => a.rescheduledFrom).filter((id): id is string => !!id));
  return appointments.filter((a) => !(a.status === "rescheduled" && replaced.has(a.id))).map((a) => {
    const kind = activityKind(a);
    return {
      id: `${a.id}:${kind}`,
      appointmentId: a.id,
      kind,
      title: TITLES[kind],
      doctorName: a.doctor.fullName,
      date: a.date,
      startTime: a.startTime,
      status: a.status,
    };
  });
}
