import { usePathname } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { FloatingTabBar, PillNavbar, type NavItemModel } from "@/shared/components/nav";
import { KeyboardArea } from "@/shared/components/ui";

import { useNavChrome } from "../../../patients/lib/useNavChrome";
import { clinicDay } from "../../lib/dashboard";
import { AI_ASSISTANT_SWITCH } from "../../ai-switch";
import { STAFF_DEMO_MODE } from "../../demo";
import { useAiStatus } from "../../hooks/useAiStatus";
import { usePendingCardCount } from "../../hooks/useApprovalCards";
import { useNow } from "../../hooks/useNow";
import { useStaffNavBadges } from "../../hooks/useStaffNavBadges";
import { useExpiryTicker } from "../../hooks/useStaffDemo";
import { activeStaffItem, navFor, overflowFor, phoneTabsFor, staffPageTitle, type StaffNavItem, type StaffWorkspaceRole } from "../../nav";
import { StaffBottomNav } from "./StaffBottomNav";
import { StaffProfileMenu } from "./StaffProfileMenu";
import { StaffTopbar } from "./StaffTopbar";

type AssistantModule = typeof import("../../assistant/DemoAssistantMount");

/* Plan 36d: AgentDesk AI loads only behind the literal demo guard. In a production build Metro
replaces `__DEV__` with false and drops the require, so no assistant code or text is bundled. */
const demoAssistant: AssistantModule | null =
  __DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("../../assistant/DemoAssistantMount") as AssistantModule)
    : null;

/* Plan 70e (Q4): the live AgentDesk AI loads only behind the literal app switch, and never in demo
mode. Expo inlines EXPO_PUBLIC_* at build time, so a build without the switch drops the require.
It shows only while GET /ai/status says the assistant is available. */
const liveAssistant: AssistantModule | null =
  process.env.EXPO_PUBLIC_AI_ASSISTANT === "1" && !(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1")
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("../../assistant/LiveAssistantMount") as AssistantModule)
    : null;

const NAV_LABEL: Record<StaffWorkspaceRole, string> = {
  admin: "Admin navigation",
  receptionist: "Receptionist navigation",
  doctor: "Doctor navigation",
};

/**
 * The Admin / Receptionist / Doctor frame (plan 52). Phones: compact top bar + bottom tabs
 * (unchanged). Tablets: top bar + floating tab bar. Desktop: dark pill navbar + top bar.
 */
export function StaffShell({ role, user, children }: { role: StaffWorkspaceRole; user: AuthUser; children: ReactNode }) {
  const chrome = useNavChrome();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const pathname = usePathname();
  // Plan 70e: the server's word on the live assistant and real cards (always off without the switch).
  const ai = useAiStatus(role, AI_ASSISTANT_SWITCH && role !== "doctor");
  const withCards = !STAFF_DEMO_MODE && ai.cards;
  const assistant = demoAssistant ?? (ai.assistant ? liveAssistant : null);
  const title = staffPageTitle(role, pathname, STAFF_DEMO_MODE, withCards);
  const activeKey = activeStaffItem(role, pathname, STAFF_DEMO_MODE, withCards)?.key;
  const demoBadges = useStaffNavBadges(role);
  const pendingCards = usePendingCardCount(withCards);
  const badges = withCards ? { ...demoBadges, approvals: role === "admin" ? pendingCards : 0, requests: role === "receptionist" ? pendingCards : 0 } : demoBadges;
  // Plan 36b: sample requests expire on time on every staff screen (no-op when demo mode is off).
  useExpiryTicker();
  const day = clinicDay(useNow()).today;
  const phone = chrome === "bottom";
  const closeAssistant = useCallback(() => setAssistantOpen(false), []);
  // The command assistant is a front-desk tool (plan 36d). Doctors only review requests (plan 38, decision 3).
  const frontDesk = role === "doctor" ? null : role;

  const toModel = (item: StaffNavItem): NavItemModel => ({
    key: item.key,
    label: item.label,
    icon: item.icon,
    href: item.href,
    badge: badges[item.key],
  });
  const items = phoneTabsFor(role, STAFF_DEMO_MODE, withCards).map(toModel);
  const overflow = overflowFor(role, STAFF_DEMO_MODE, withCards).map(toModel);

  const topbar = (
    <StaffTopbar
      title={title}
      user={user}
      day={day}
      compact={phone}
      showProfile={chrome !== "pill"}
      showLogo={chrome === "floating"}
      assistant={
        assistant && frontDesk ? (
          <assistant.AssistantLauncher open={assistantOpen} compact={phone} onPress={() => setAssistantOpen((o) => !o)} />
        ) : undefined
      }
    />
  );

  return (
    <View className="flex-1 flex-row bg-canvas-subtle">
      <View className="min-w-0 flex-1">
        {chrome === "pill" ? (
          <PillNavbar
            items={items}
            overflow={overflow}
            activeKey={activeKey}
            label={NAV_LABEL[role]}
            homeHref={navFor(role)[0]?.href ?? "/"}
            right={<StaffProfileMenu user={user} trigger="pill" />}
          />
        ) : null}
        {topbar}
        <KeyboardArea>{children}</KeyboardArea>
        {chrome === "bottom" ? <StaffBottomNav role={role} withCards={withCards} /> : null}
        {chrome === "floating" ? (
          <FloatingTabBar items={items} overflow={overflow} activeKey={activeKey} label={NAV_LABEL[role]} />
        ) : null}
      </View>
      {assistant && frontDesk ? (
        // Full screen over the whole staff app (its own Modal layer).
        <assistant.AssistantMount userId={user.id} role={frontDesk} open={assistantOpen} onClose={closeAssistant} />
      ) : null}
    </View>
  );
}
