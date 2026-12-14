import { PatientHome } from "@/features/patients/components/dashboard/PatientHome";
import { useAuth } from "@/shared/auth/AuthProvider";

export default function PatientOverviewRoute() {
  const { user } = useAuth();
  // The layout's guard renders this only for a signed-in patient.
  return user ? <PatientHome user={user} /> : null;
}
