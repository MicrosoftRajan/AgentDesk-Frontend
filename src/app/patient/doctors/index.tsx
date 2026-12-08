import { useLocalSearchParams } from "expo-router";

import { FindDoctorsScreen } from "@/features/appointments/components/FindDoctorsScreen";

export default function FindDoctorsRoute() {
  const { q, intent } = useLocalSearchParams<{ q?: string; intent?: string }>();
  return <FindDoctorsScreen initialQuery={q ?? ""} intent={intent} />;
}
