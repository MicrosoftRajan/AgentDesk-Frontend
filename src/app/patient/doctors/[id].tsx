import { useLocalSearchParams } from "expo-router";

import { DoctorBookingScreen } from "@/features/appointments/components/DoctorBookingScreen";

export default function DoctorRoute() {
  const { id, intent } = useLocalSearchParams<{ id: string; intent?: string }>();
  return <DoctorBookingScreen key={id} doctorId={id} intent={intent} />;
}
