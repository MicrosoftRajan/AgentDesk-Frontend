import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator } from "react-native";

import { useRoleGuard } from "@/shared/auth/guard";
import { WorkspaceOutlet } from "@/shared/components/nav";
import { Screen } from "@/shared/components/ui";

import { navFor } from "../../nav";
import { StaffShell } from "../shell/StaffShell";
import { DoctorAppointmentScreen } from "./appointments/DoctorAppointmentScreen";
import { DoctorAppointmentsScreen } from "./appointments/DoctorAppointmentsScreen";
import { SampleVisitScreen } from "./appointments/SampleVisitScreen";
import { DoctorOverviewScreen } from "./DoctorOverviewScreen";
import { DoctorNotificationsScreen } from "./notifications/DoctorNotificationsScreen";
import { DoctorPatientScreen } from "./patients/DoctorPatientScreen";
import { DoctorPatientsScreen } from "./patients/DoctorPatientsScreen";
import { SamplePatientScreen } from "./patients/SamplePatientScreen";
import { DoctorProfileScreen } from "./profile/DoctorProfileScreen";
import { parseChangeRequestStatus } from "../../lib/change-requests";
import { DoctorRequestScreen } from "./requests/DoctorRequestScreen";
import { DoctorRequestsScreen } from "./requests/DoctorRequestsScreen";
import { DoctorScheduleScreen } from "./schedule/DoctorScheduleScreen";

/* Route bodies for app/staff/doctor/ (plan 38). The workspace admits only doctors: everyone else
is sent to sign in or to their own workspace. This guard only shapes what the app shows; the
server checks the token and role on every request and scopes a doctor to their own visits. */

/* A stable one-role list, so the guard's effect does not re-run on every render. */
const ONLY_DOCTOR = ["doctor"] as const;
const TABS = navFor("doctor", true).map((item) => item.href);
/* Sample ids: the seed's UUID-shaped ids and the store's generated "visit-N". */
const SAMPLE_ID = /^[a-z0-9-]{1,40}$/;

function Waiting() {
  return (
    <Screen className="items-center justify-center">
      <ActivityIndicator />
    </Screen>
  );
}

export function DoctorLayout() {
  const user = useRoleGuard(ONLY_DOCTOR);
  if (!user) return <Waiting />;
  return (
    <StaffShell role="doctor" user={user}>
      <WorkspaceOutlet ground="canvas-subtle" home="/staff/doctor" tabs={TABS} />
    </StaffShell>
  );
}

export function DoctorOverviewRoute() {
  const user = useRoleGuard(ONLY_DOCTOR);
  if (!user) return <Waiting />;
  return <DoctorOverviewScreen user={user} />;
}

/* Appointment routes (plan 38c). They render inside DoctorLayout, which admitted only doctors;
the server returns only the doctor's own visits and refuses any doctor write. */

export function DoctorAppointmentsRoute() {
  return <DoctorAppointmentsScreen />;
}

export function DoctorAppointmentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Passed through as the front desk does: the server validates the UUID (400) and the owner (404).
  return <DoctorAppointmentScreen key={String(id)} id={String(id)} />;
}

export function DoctorSampleVisitRoute() {
  const { id, action } = useLocalSearchParams<{ id: string; action?: string }>();
  const safe = typeof id === "string" && SAMPLE_ID.test(id) ? id : "";
  return <SampleVisitScreen key={`${safe}:${action ?? ""}`} id={safe} reschedule={action === "reschedule"} />;
}

/* Patient routes (plan 38d). The server shows a doctor only patients they care for. */

export function DoctorPatientsRoute() {
  return <DoctorPatientsScreen />;
}

export function DoctorPatientRoute() {
  const { id, ask } = useLocalSearchParams<{ id: string; ask?: string }>();
  // Passed through: the server validates the UUID (400) and the care relationship (404).
  // `ask=1` (plan 39e, from the list's Ask AI) opens the summary panel once.
  return <DoctorPatientScreen key={String(id)} id={String(id)} askOnOpen={ask === "1"} />;
}

export function DoctorSamplePatientRoute() {
  const { id, ask } = useLocalSearchParams<{ id: string; ask?: string }>();
  const safe = typeof id === "string" && SAMPLE_ID.test(id) ? id : "";
  return <SamplePatientScreen key={safe} id={safe} askOnOpen={ask === "1"} />;
}

/* Schedule route (plan 38e). Real hours and free times are read-only. */

export function DoctorScheduleRoute() {
  return <DoctorScheduleScreen />;
}

/* "Can't attend" requests (plan 55c). The server returns only the doctor's own requests (404 otherwise). */

export function DoctorRequestsRoute() {
  const { status } = useLocalSearchParams<{ status?: string }>();
  const initial = parseChangeRequestStatus(status);
  return <DoctorRequestsScreen key={initial ?? "all"} initialStatus={initial} />;
}

export function DoctorRequestRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Passed through: the server validates the UUID (400) and the owner (404).
  return <DoctorRequestScreen key={String(id)} id={String(id)} />;
}

/* Notifications and profile (plan 38f). Notifications are sample data in development demo mode
only; profile is real (session + /doctors/me). Plan 39-fix removed the doctor AI request routes. */

export function DoctorNotificationsRoute() {
  return <DoctorNotificationsScreen />;
}

export function DoctorProfileRoute() {
  const user = useRoleGuard(ONLY_DOCTOR);
  if (!user) return <Waiting />;
  return <DoctorProfileScreen user={user} />;
}

