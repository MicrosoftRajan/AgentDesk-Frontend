import { useLocalSearchParams } from "expo-router";

import { AppointmentDetailsScreen } from "@/features/appointments/components/AppointmentDetailsScreen";

export default function AppointmentRoute() {
  const { id, action } = useLocalSearchParams<{ id: string; action?: string }>();
  return <AppointmentDetailsScreen key={`${id}:${action ?? ""}`} id={id} reschedule={action === "reschedule"} />;
}
