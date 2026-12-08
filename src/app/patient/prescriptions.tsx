import { DemoPrescriptionsScreen } from "@/features/patients/components/demo/DemoScreens";
import { PrescriptionsScreen } from "@/features/patients/components/prescriptions/PrescriptionsScreen";
import { useDemoData } from "@/features/patients/fixtures";

/* Plan 48d: real prescriptions from the server. Development demo mode (plan 31) still shows labelled samples. */
export default function PrescriptionsRoute() {
  const demo = useDemoData("prescriptions");
  if (demo) return <DemoPrescriptionsScreen items={demo} />;
  return <PrescriptionsScreen />;
}
