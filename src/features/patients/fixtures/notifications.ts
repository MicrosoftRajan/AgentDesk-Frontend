import type { DemoNotification } from "./types";

/* Fictional, generic notifications (plan 31). No appointment dates, doctors, or times, and
nothing here was ever sent. Fixed timestamps around the fixture date 2026-11-01 (IST). */
export const demoNotifications: DemoNotification[] = [
  {
    id: "demo-ntf-1",
    sample: true,
    title: "How visit reminders work",
    message: "Once reminders are live, you'll get one the day before each booked visit. This is a sample message.",
    category: "reminder",
    createdAt: "2026-11-01T09:30:00+05:30",
    isRead: false,
  },
  {
    id: "demo-ntf-2",
    sample: true,
    title: "Complete your profile",
    message: "Adding your date of birth and phone number helps the clinic reach you. Sample notification.",
    category: "profile",
    createdAt: "2026-10-31T18:05:00+05:30",
    isRead: false,
  },
  {
    id: "demo-ntf-3",
    sample: true,
    title: "Clinic announcement",
    message: "Example announcement: the clinic will share holiday hours here. No real schedule is shown.",
    category: "announcement",
    createdAt: "2026-10-30T11:00:00+05:30",
    isRead: true,
  },
  {
    id: "demo-ntf-4",
    sample: true,
    title: "Prescriptions in the app",
    message: "When this feature ships, prescriptions from your visits will appear under Prescriptions. Sample message.",
    category: "prescription",
    createdAt: "2026-10-28T14:20:00+05:30",
    isRead: true,
  },
  {
    id: "demo-ntf-5",
    sample: true,
    title: "Report ready (example)",
    message: "This is how a report-ready notice will look. No report has been uploaded.",
    category: "report",
    createdAt: "2026-10-25T16:45:00+05:30",
    isRead: true,
  },
  {
    id: "demo-ntf-6",
    sample: true,
    title: "Keep your contact details current",
    message: "Sample reminder to check your phone number in Profile.",
    category: "profile",
    createdAt: "2026-10-20T10:10:00+05:30",
    isRead: true,
  },
];
