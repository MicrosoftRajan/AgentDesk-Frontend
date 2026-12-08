import { PatientOverview } from "@/features/patients/components/dashboard/PatientOverview";
import { useAuth } from "@/shared/auth/AuthProvider";

export default function PatientOverviewRoute() {
  const { user } = useAuth();
  // The layout's guard renders this only for a signed-in patient.
  return user ? <PatientOverview user={user} /> : null;
}
