import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { FloatingTabBar, PillNavbar, type NavItemModel } from "@/shared/components/nav";
import { KeyboardArea } from "@/shared/components/ui";

import { useNavChrome } from "../../lib/useNavChrome";
import { activeNavItem, pageTitle, patientOverflow, patientTabs, type PatientNavItem } from "../../nav";
import { PatientBottomNavigation } from "./PatientBottomNavigation";
import { PatientDashboardHeader } from "./PatientDashboardHeader";
import { ProfileMenu } from "./ProfileMenu";

/* Short tab labels in the tablet bar (as on phones); full labels in the desktop navbar and the More menu. */
const toModel = (item: PatientNavItem, short = false): NavItemModel => ({
  key: item.key,
  label: short && item.tab ? item.tab : item.label,
  icon: item.icon,
  href: item.href,
  soon: item.soon,
});
const barItems = patientTabs.map((item) => toModel(item, true));
const pillItems = patientTabs.map((item) => toModel(item));
const moreItems = patientOverflow.map((item) => toModel(item));

/**
 * The patient area frame (plan 52). Phones: compact header + bottom tabs (unchanged). Tablets:
 * header + floating tab bar. Desktop: dark pill navbar + header.
 */
export function PatientShell({ user, children }: { user: AuthUser; children: ReactNode }) {
  const chrome = useNavChrome();
  const pathname = usePathname();
  const title = pageTitle(pathname);
  const activeKey = activeNavItem(pathname)?.key;

  if (chrome === "bottom") {
    return (
      <View className="flex-1 flex-row bg-canvas">
        <View className="min-w-0 flex-1">
          <PatientDashboardHeader title={title} user={user} compact />
          <KeyboardArea>{children}</KeyboardArea>
          <PatientBottomNavigation />
        </View>
      </View>
    );
  }

  if (chrome === "floating") {
    return (
      <View className="flex-1 bg-canvas">
        <PatientDashboardHeader title={title} user={user} compact={false} showLogo />
        <KeyboardArea>{children}</KeyboardArea>
        <FloatingTabBar items={barItems} overflow={moreItems} activeKey={activeKey} label="Patient navigation" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas">
      <PillNavbar
        items={pillItems}
        overflow={moreItems}
        activeKey={activeKey}
        label="Patient navigation"
        homeHref="/patient"
        right={<ProfileMenu user={user} trigger="pill" />}
      />
      <PatientDashboardHeader title={title} user={user} compact={false} showProfile={false} />
      <KeyboardArea>{children}</KeyboardArea>
    </View>
  );
}
