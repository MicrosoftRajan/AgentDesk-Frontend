import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator } from "react-native";

import { useRoleGuard } from "@/shared/auth/guard";
import { WorkspaceOutlet } from "@/shared/components/nav";
import { Screen } from "@/shared/components/ui";

import { AI_ASSISTANT_SWITCH } from "../ai-switch";
import { navFor, type FrontDeskRole } from "../nav";
import { parseApprovalFilter } from "../lib/approvals";
import { parseChangeRequestStatus } from "../lib/change-requests";
import { parseRequestKind } from "../lib/requests";
import { ApprovalDetailScreen } from "./approvals/ApprovalDetailScreen";
import { ApprovalsScreen } from "./approvals/ApprovalsScreen";
import { LiveApprovalDetailScreen, LiveApprovalsScreen, LiveMyRequestsScreen } from "./approvals/LiveApprovalsScreen";
import { AppointmentsScreen } from "./appointments/AppointmentsScreen";
import { ChangeRequestDetailScreen } from "./change-requests/ChangeRequestDetailScreen";
import { ChangeRequestsScreen } from "./change-requests/ChangeRequestsScreen";
import { BookAppointmentScreen } from "./appointments/BookAppointmentScreen";
import { StaffAppointmentScreen } from "./appointments/StaffAppointmentScreen";
import { DoctorRecordScreen } from "./doctors/DoctorRecordScreen";
import { DoctorsScreen } from "./doctors/DoctorsScreen";
import { PatientRecordScreen } from "./patients/PatientRecordScreen";
import { PatientsScreen } from "./patients/PatientsScreen";
import { RegisterPatientScreen } from "./patients/RegisterPatientScreen";
import { MyRequestsScreen } from "./requests/MyRequestsScreen";
import { NewRequestScreen } from "./requests/NewRequestScreen";
import { StaffShell } from "./shell/StaffShell";
import { StaffDashboardScreen } from "./StaffDashboardScreen";
import { AddStaffScreen } from "./team/AddStaffScreen";
import { StaffListScreen } from "./team/StaffListScreen";
import { StaffMemberScreen } from "./team/StaffMemberScreen";

/* Route bodies for app/staff/{admin,receptionist}/ (plan 34). Each workspace admits exactly one
role: everyone else is sent to sign in or to their own workspace. These guards only shape what
the app shows; the server checks the token and role on every request and is the security boundary. */

/* Stable one-role lists, so the guard's effect does not re-run on every render. */
const ONLY = { admin: ["admin"], receptionist: ["receptionist"] } as const;
const TABS = { admin: navFor("admin", true).map((i) => i.href), receptionist: navFor("receptionist", true).map((i) => i.href) };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Waiting() {
  return (
    <Screen className="items-center justify-center">
      <ActivityIndicator />
    </Screen>
  );
}

export function FrontDeskLayout({ role }: { role: FrontDeskRole }) {
  const user = useRoleGuard(ONLY[role]);
  if (!user) return <Waiting />;
  return (
    <StaffShell role={role} user={user}>
      <WorkspaceOutlet ground="canvas-subtle" home={`/staff/${role}`} tabs={TABS[role]} />
    </StaffShell>
  );
}

export function FrontDeskDashboard({ role }: { role: FrontDeskRole }) {
  const user = useRoleGuard(ONLY[role]);
  if (!user) return <Waiting />;
  return <StaffDashboardScreen role={role} user={user} />;
}

/* Appointment routes (plan 35b). They render inside FrontDeskLayout, which has already admitted
only this role; the server checks the role again on every request. */

export function FrontDeskAppointments({ role }: { role: FrontDeskRole }) {
  return <AppointmentsScreen role={role} />;
}

export function FrontDeskBook({ role }: { role: FrontDeskRole }) {
  const { patient, doctor, date } = useLocalSearchParams<{ patient?: string; doctor?: string; date?: string }>();
  const patientId = typeof patient === "string" && UUID.test(patient) ? patient : undefined;
  const doctorId = typeof doctor === "string" && UUID.test(doctor) ? doctor : undefined;
  // The server re-checks the booking window; a malformed or past date just falls back to today.
  const day = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;
  return (
    <BookAppointmentScreen
      key={`${patientId ?? ""}:${doctorId ?? ""}:${day ?? ""}`}
      role={role}
      patientId={patientId}
      doctorId={doctorId}
      date={day}
    />
  );
}

export function FrontDeskAppointment({ role }: { role: FrontDeskRole }) {
  const { id, action } = useLocalSearchParams<{ id: string; action?: string }>();
  return <StaffAppointmentScreen key={`${id}:${action ?? ""}`} role={role} id={String(id)} reschedule={action === "reschedule"} />;
}

/* Patient routes (plan 35c). Same rule: inside FrontDeskLayout, server checks every request. */

export function FrontDeskPatients({ role }: { role: FrontDeskRole }) {
  return <PatientsScreen role={role} />;
}

export function FrontDeskRegisterPatient({ role }: { role: FrontDeskRole }) {
  return <RegisterPatientScreen role={role} />;
}

export function FrontDeskPatient({ role }: { role: FrontDeskRole }) {
  const { id, action } = useLocalSearchParams<{ id: string; action?: string }>();
  return <PatientRecordScreen key={`${id}:${action ?? ""}`} role={role} id={String(id)} edit={action === "edit"} />;
}

/* Doctor routes (plan 35d). Editing is admin-only on the server; the screen also hides it for receptionists. */

export function FrontDeskDoctors({ role }: { role: FrontDeskRole }) {
  return <DoctorsScreen role={role} />;
}

export function FrontDeskDoctor({ role }: { role: FrontDeskRole }) {
  const { id, action } = useLocalSearchParams<{ id: string; action?: string }>();
  return <DoctorRecordScreen key={`${id}:${action ?? ""}`} role={role} id={String(id)} edit={action === "edit"} />;
}

/* Approval Center routes (plan 36b). Admin only: they live under app/staff/admin/, whose layout admits
only admins. Sample data in development demo mode. Plan 70e: with the app switch on (and demo mode
off), real approval cards; otherwise the screens say the feature isn't available. */

export function FrontDeskApprovals() {
  const { status } = useLocalSearchParams<{ status?: string }>();
  const filter = parseApprovalFilter(status);
  return AI_ASSISTANT_SWITCH ? <LiveApprovalsScreen filter={filter} /> : <ApprovalsScreen filter={filter} />;
}

export function FrontDeskApproval() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return AI_ASSISTANT_SWITCH ? (
    <LiveApprovalDetailScreen key={String(id)} id={String(id)} role="admin" />
  ) : (
    <ApprovalDetailScreen key={String(id)} id={String(id)} />
  );
}

/* Visit change routes (plan 55c), admin only: they live under app/staff/admin/, whose layout admits
only admins. Real API; the server checks the admin role again on every call. */

export function AdminVisitChanges() {
  const { status } = useLocalSearchParams<{ status?: string }>();
  const initial = parseChangeRequestStatus(status);
  return <ChangeRequestsScreen key={initial ?? "all"} initialStatus={initial} />;
}

export function AdminVisitChange() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Passed through: the server validates the UUID (400) and the request (404).
  return <ChangeRequestDetailScreen key={String(id)} id={String(id)} />;
}

/* Receptionist request routes (plan 36c). They live under app/staff/receptionist/, whose layout admits
only receptionists. Sample data in development demo mode; each receptionist sees only their own requests.
Plan 70e: with the app switch on, their own real cards (the server scopes them). The manual "New
request" form stays demo-only (70e Q1): real cards come only from AgentDesk AI. */

const SAMPLE_ID = /^[a-z0-9-]{1,40}$/;

export function FrontDeskRequests() {
  const { status } = useLocalSearchParams<{ status?: string }>();
  const filter = parseApprovalFilter(status);
  return AI_ASSISTANT_SWITCH ? <LiveMyRequestsScreen filter={filter} /> : <MyRequestsScreen filter={filter} />;
}

export function FrontDeskNewRequest() {
  const { visit, kind } = useLocalSearchParams<{ visit?: string; kind?: string }>();
  const visitId = typeof visit === "string" && SAMPLE_ID.test(visit) ? visit : undefined;
  return <NewRequestScreen key={`${visitId ?? ""}:${kind ?? ""}`} visitId={visitId} kind={parseRequestKind(kind)} />;
}

export function FrontDeskRequest() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return AI_ASSISTANT_SWITCH ? (
    <LiveApprovalDetailScreen key={String(id)} id={String(id)} role="receptionist" />
  ) : (
    <ApprovalDetailScreen key={String(id)} id={String(id)} role="receptionist" />
  );
}

/* Staff accounts (plan 40). Admin only: these render inside the admin FrontDeskLayout, which admits
only admins; the server checks the role again on every request. */

export function AdminStaffList() {
  return <StaffListScreen />;
}

export function AdminAddStaff() {
  return <AddStaffScreen />;
}

export function AdminStaffMember() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StaffMemberScreen id={typeof id === "string" ? id : ""} />;
}
