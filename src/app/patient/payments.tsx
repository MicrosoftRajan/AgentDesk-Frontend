import { DemoPaymentsScreen } from "@/features/patients/components/demo/DemoScreens";
import { PendingScreen } from "@/features/patients/components/PendingScreen";
import { useDemoData } from "@/features/patients/fixtures";

/* No backend yet. Development demo mode (plan 31) shows labelled samples; otherwise the honest pending screen. */
export default function PaymentsRoute() {
  const demo = useDemoData("payments");
  if (demo) return <DemoPaymentsScreen items={demo} />;
  return (
    <PendingScreen
      stage="soon"
      icon="payment"
      title="Payments"
      description="Receipts and payment history for your visits will appear here. This feature isn't available yet."
    />
  );
}
