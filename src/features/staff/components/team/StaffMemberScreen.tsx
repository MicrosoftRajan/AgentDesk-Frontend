import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ROLE_LABELS } from "@/shared/auth/roles";
import { Avatar, Badge, Button, Card, EmptyState, Modal, Text, useToast } from "@/shared/components/ui";
import { toRemoteError } from "@/shared/hooks/useRemoteData";
import { cn } from "@/shared/lib/cn";

import { layoutFor } from "../../../patients/lib/layout";
import { changeStaffRole, resendStaffInvite, setStaffDisabled, type StaffMember } from "../../api/staff";
import { useStaffMemberRecord } from "../../hooks/useStaffTeam";
import { disableWarning, roleChange, staffErrorMessage, staffStatus } from "../../lib/team";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { SectionBody, SectionCard } from "../SectionCard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorText(error: unknown) {
  return error instanceof ApiError ? staffErrorMessage(error.code, error.message) : toRemoteError(error).message;
}

/** One staff member (plan 40), admin only: details, invitation status, and admin ↔ receptionist. */
export function StaffMemberScreen({ id }: { id: string }) {
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const record = useStaffMemberRecord(UUID.test(id) ? id : "00000000-0000-4000-8000-000000000000");

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn("mx-auto w-full max-w-[760px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      {!UUID.test(id) || (record.status === "error" && record.error.code === "STAFF_NOT_FOUND") ? (
        <EmptyState
          icon="users"
          title="Staff member not found"
          description="They may have been removed, or the link is wrong."
          action={<Button title="All staff" variant="outline" size="md" onPress={() => router.replace(staffPaths.team)} />}
        />
      ) : (
        <SectionCard title="Staff member">
          <SectionBody section={record} skeletonLines={5}>
            {(member) => <MemberBody member={member} onChanged={record.reload} />}
          </SectionBody>
        </SectionCard>
      )}
    </ScrollView>
  );
}

function MemberBody({ member, onChanged }: { member: StaffMember; onChanged: () => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [confirmingAccess, setConfirmingAccess] = useState(false);
  const [busy, setBusy] = useState<"role" | "invite" | "access" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const status = staffStatus(member);
  const change = user ? roleChange(member, user) : ({ allowed: false, reason: "" } as const);

  const run = async (kind: "role" | "invite" | "access", task: () => Promise<StaffMember>, success: string) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await task();
      toast({ message: success, tone: "success" });
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
      setConfirming(false);
      setConfirmingAccess(false);
    }
  };

  return (
    <View className="gap-5 p-5">
      <PageHeader title={member.fullName} />
      <View className="flex-row items-center gap-4">
        <Avatar name={member.fullName} seed={member.id} size="lg" />
        <View className="min-w-0 flex-1 gap-1.5">
          <View className="flex-row flex-wrap gap-2">
            <Badge label={ROLE_LABELS[member.role]} />
            <Badge label={status.label} tone={status.tone} />
          </View>
          <Text variant="body-sm" numberOfLines={1}>
            {member.email}
          </Text>
          {member.phone ? (
            <Text variant="body-sm" tone="secondary">
              {member.phone}
            </Text>
          ) : null}
        </View>
      </View>

      {member.invitePending && !member.disabled ? (
        <Card tone="outline" padding="md" className="gap-3">
          <Text variant="label">Waiting for them to set a password</Text>
          <Text variant="body-sm" tone="secondary">
            They can&apos;t sign in until they open the invitation email. Links last 72 hours; sending a new one cancels the old one.
          </Text>
          <View className="flex-row">
            <Button
              title="Resend invitation"
              variant="outline"
              size="sm"
              loading={busy === "invite"}
              disabled={busy !== null}
              onPress={() => void run("invite", () => resendStaffInvite(member.id), `New invitation sent to ${member.email}`)}
            />
          </View>
        </Card>
      ) : null}

      <Card tone="outline" padding="md" className="gap-3">
        <Text variant="label">Role</Text>
        {change.allowed ? (
          <>
            <Text variant="body-sm" tone="secondary">
              {member.role === "admin"
                ? "Admins manage staff, doctors and approvals. Receptionists run the front desk."
                : "Admins can manage staff, doctors and approvals."}
            </Text>
            <View className="flex-row">
              <Button
                title={change.to === "admin" ? "Make admin" : "Make receptionist"}
                variant="outline"
                size="sm"
                disabled={busy !== null}
                onPress={() => setConfirming(true)}
              />
            </View>
          </>
        ) : (
          <Text variant="body-sm" tone="secondary">
            {change.reason}
          </Text>
        )}
        {member.doctorId ? (
          <View className="flex-row">
            <Button title="Open doctor profile" variant="text" size="sm" onPress={() => router.push(staffPaths.doctor("admin", member.doctorId!))} />
          </View>
        ) : null}
      </Card>

      <Card tone="outline" padding="md" className="gap-3">
        <Text variant="label">Account access</Text>
        <Text variant="body-sm" tone="secondary">
          {member.id === user?.id
            ? "You can't disable your own account. Another admin can."
            : member.disabled
              ? "This account is disabled. They can't sign in, and their visits and records are kept."
              : "Disable the account when someone leaves. Their visits and records are kept."}
        </Text>
        {member.id === user?.id ? null : (
          <View className="flex-row">
            <Button
              title={member.disabled ? "Enable account" : "Disable account"}
              variant="outline"
              size="sm"
              disabled={busy !== null}
              onPress={() => setConfirmingAccess(true)}
            />
          </View>
        )}
      </Card>

      {error ? (
        <Text variant="body-sm" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <Modal
        visible={confirmingAccess}
        onClose={() => setConfirmingAccess(false)}
        dismissible={busy === null}
        title={member.disabled ? `Enable ${member.fullName}?` : `Disable ${member.fullName}?`}
        description={member.disabled ? "They'll be able to sign in again with their own password." : disableWarning(member)}
        actions={
          <>
            <Button title="Keep as is" variant="text" size="md" disabled={busy !== null} onPress={() => setConfirmingAccess(false)} />
            <Button
              title={member.disabled ? "Enable account" : "Disable account"}
              size="md"
              loading={busy === "access"}
              disabled={busy !== null}
              onPress={() =>
                void run("access", () => setStaffDisabled(member.id, !member.disabled), member.disabled ? "Account enabled" : "Account disabled")
              }
            />
          </>
        }
      />

      {change.allowed ? (
        <Modal
          visible={confirming}
          onClose={() => setConfirming(false)}
          dismissible={busy === null}
          title={change.to === "admin" ? `Make ${member.fullName} an admin?` : `Make ${member.fullName} a receptionist?`}
          description={`${
            change.to === "admin" ? "They'll be able to manage staff, doctors and approvals." : "They'll lose access to staff, doctors and approvals."
          } They'll be signed out and need to sign in again.`}
          actions={
            <>
              <Button title="Keep as is" variant="text" size="md" disabled={busy !== null} onPress={() => setConfirming(false)} />
              <Button
                title={change.to === "admin" ? "Make admin" : "Make receptionist"}
                size="md"
                loading={busy === "role"}
                disabled={busy !== null}
                onPress={() => void run("role", () => changeStaffRole(member.id, change.to), "Role changed")}
              />
            </>
          }
        />
      ) : null}
    </View>
  );
}
