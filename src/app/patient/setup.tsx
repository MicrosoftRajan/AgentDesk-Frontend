import { PatientSetupScreen } from "@/features/patients/components/profile/PatientSetupScreen";
import { useAuth } from "@/shared/auth/AuthProvider";

export default function PatientSetupRoute() {
  const { user } = useAuth();
  return user ? <PatientSetupScreen user={user} /> : null;
}
