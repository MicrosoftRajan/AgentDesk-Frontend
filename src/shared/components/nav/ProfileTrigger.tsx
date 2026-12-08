import type { AuthUser } from "@/shared/api/auth";
import { Avatar, Text } from "@/shared/components/ui";

/** Plan 52: how a profile menu's button looks. `avatar`: the round avatar (headers, phones).
`pill`: a pill with the avatar and first name, for the desktop navbar (grey in the light theme, white in the dark). */
export type ProfileTriggerKind = "avatar" | "pill";

const focus = "web:focus-visible:outline-2 web:focus-visible:outline-offset-2";

/** `light`: the light theme, where the navbar is light, so the pill is a soft grey instead of white. */
export function profileTriggerClass(kind: ProfileTriggerKind, light = false): string {
  return kind === "pill"
    ? `h-12 flex-row items-center gap-2 rounded-full pl-1 pr-4 web:transition-opacity web:hover:opacity-90 active:opacity-80 ${focus} ${light ? "bg-surface-secondary web:focus-visible:outline-accent" : "bg-brand-on-ink web:focus-visible:outline-glass-text"}`
    : `rounded-full web:transition-opacity web:hover:opacity-85 active:opacity-75 ${focus} web:focus-visible:outline-accent`;
}

export function ProfileTriggerContent({ user, kind, size = "sm", light = false }: { user: AuthUser; kind: ProfileTriggerKind; size?: "sm" | "md"; light?: boolean }) {
  const avatar = <Avatar name={user.fullName} src={user.avatarUrl ?? undefined} seed={user.id} size={size} />;
  if (kind === "avatar") return avatar;
  const first = user.fullName.trim().split(/\s+/)[0] ?? user.fullName;
  return (
    <>
      {avatar}
      {/* Black text in both cases: theme text on the light theme's grey pill, fixed dark ink on the dark theme's white pill. */}
      <Text variant="body-sm" tone={light ? "default" : "light"} numberOfLines={1} className="max-w-[140px] font-inter-semibold">
        {first}
      </Text>
    </>
  );
}
