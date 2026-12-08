import { DemoRecordsScreen } from "@/features/patients/components/demo/DemoScreens";
import { RecordsScreen } from "@/features/patients/components/records/RecordsScreen";
import { useDemoData } from "@/features/patients/fixtures";

/* Plan 49c: real records from the server (upload, open, delete). Development demo mode (plan 31) still shows labelled samples. */
export default function RecordsRoute() {
  const demo = useDemoData("medicalRecords");
  if (demo) return <DemoRecordsScreen items={demo} />;
  return <RecordsScreen />;
}
