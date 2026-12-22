import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Pressable } from "react-native";

import { ApiError } from "@/shared/api/client";
import { resetPassword } from "@/shared/api/auth";
import { Button, Input, Text } from "@/shared/components/ui";

import { AuthCanvas } from "./AuthCanvas";
import { hasErrors, isResetToken, validateResetPassword } from "./lib/auth-form";

function failure(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === "NETWORK") return "Could not reach the clinic. Check your connection and try again.";
    if (error.code === "INVALID_RESET_TOKEN") return "This link has expired or was already used. Ask for a new one.";
    if (error.code === "VALIDATION_ERROR") return "Choose a less common password of at least 8 characters.";
    return error.message;
  }
  return "Could not set the password";
}

/**
 * Set a password from an emailed link (plan 40). Staff invitations open it with `invite=1`; a
 * password-reset email opens it without. The token is sent once and kept only in memory. On
 * success nobody is signed in: the person signs in with the new password.
 */
export function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string; invite?: string }>();
  const token = isResetToken(params.token) ? params.token : null;
  const invite = params.invite === "1";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  const errors = tried ? validateResetPassword({ password, confirm }) : {};
  const title = invite ? "Set your password" : "Choose a new password";

  async function submit() {
    if (inFlight.current || !token) return;
    setTried(true);
    if (hasErrors(validateResetPassword({ password, confirm }))) return;
    inFlight.current = true;
    setSubmitting(true);
    setMessage(null);
    try {
      await resetPassword({ token, password, confirmPassword: confirm });
      setDone(true);
    } catch (error) {
      setMessage(failure(error));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <AuthCanvas title={title} subtitle="This link is incomplete. Open it again from the email, or ask for a new one.">
        <Button title="Go to sign in" variant="hero" size="lg" onPress={() => router.replace("/sign-in")} />
      </AuthCanvas>
    );
  }

  if (done) {
    return (
      <AuthCanvas title="Password set" subtitle="Sign in with your email and the password you just chose.">
        <Button title="Sign in" variant="hero" size="lg" onPress={() => router.replace("/sign-in")} />
      </AuthCanvas>
    );
  }

  return (
    <AuthCanvas
      title={title}
      subtitle={invite ? "Welcome to AgentDesk. Choose a password to finish setting up your account." : "Choose a new password for your account."}
    >
      <Input
        tone="glass"
        label="Password"
        icon="lock"
        placeholder={`At least 8 characters`}
        secure
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        autoComplete="new-password"
        textContentType="newPassword"
        disabled={submitting}
      />
      <Input
        tone="glass"
        label="Confirm password"
        icon="lock"
        placeholder="Type it again"
        secure
        value={confirm}
        onChangeText={setConfirm}
        error={errors.confirm}
        autoComplete="new-password"
        textContentType="newPassword"
        disabled={submitting}
        onSubmitEditing={() => void submit()}
      />
      {message ? (
        <Text accessibilityLiveRegion="polite" variant="body-sm" tone="glassDanger">
          {message}
        </Text>
      ) : null}
      <Button title={invite ? "Set password" : "Save password"} variant="hero" size="lg" loading={submitting} disabled={submitting} onPress={() => void submit()} />
      <Pressable accessibilityRole="link" accessibilityLabel="Back to sign in" disabled={submitting} onPress={() => router.replace("/sign-in")} className="items-center py-2">
        <Text variant="body-sm" tone="glassMuted">
          Back to sign in
        </Text>
      </Pressable>
    </AuthCanvas>
  );
}
