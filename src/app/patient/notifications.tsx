import { DemoNotificationsScreen } from "@/features/patients/components/demo/DemoScreens";
import { NotificationsScreen } from "@/features/patients/components/notifications/NotificationsScreen";
import { useDemoData } from "@/features/patients/fixtures";

/* Plan 39b: real notifications from the server. Development demo mode (plan 31) still shows labelled samples. */
export default function NotificationsRoute() {
  const demo = useDemoData("notifications");
  if (demo) return <DemoNotificationsScreen items={demo} />;
  return <NotificationsScreen />;
}
