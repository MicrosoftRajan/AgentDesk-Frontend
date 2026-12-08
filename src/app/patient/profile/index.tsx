import { PatientProfileScreen } from "@/features/patients/components/PatientProfileScreen";
import { useAuth } from "@/shared/auth/AuthProvider";

export default function PatientProfileRoute() {
  const { user } = useAuth();
  return user ? <PatientProfileScreen user={user} /> : null;
}
