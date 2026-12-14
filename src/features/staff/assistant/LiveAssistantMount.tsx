import { AssistantLayer, type AssistantMountProps } from "./AssistantMount";
import { useLiveAssistant } from "./live/useLiveAssistant";

export { AssistantLauncher } from "./AssistantMount";

/* The live AgentDesk AI (plan 70e): the same panel, answered by the plan 70d server. StaffShell loads
this file only behind the literal EXPO_PUBLIC_AI_ASSISTANT switch, and shows it only when the
server reports the assistant available. Nothing here reads the sample store or the demo engine. */

function LiveSession({ role, open, onClose }: AssistantMountProps) {
  const session = useLiveAssistant(role);
  return <AssistantLayer role={role} session={session} open={open} onClose={onClose} />;
}

/** Keyed by user and role: a different staff member or role starts a fresh conversation. */
export function AssistantMount(props: AssistantMountProps) {
  return <LiveSession key={`${props.userId}:${props.role}`} {...props} />;
}
