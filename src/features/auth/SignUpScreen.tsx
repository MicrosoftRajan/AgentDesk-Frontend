import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthProvider";
import { isPublicSignupRole, restrictedRoleMessage, ROLE_LABELS, USER_ROLES, type UserRole } from "@/shared/auth/roles";
import { workspacePath } from "@/shared/auth/workspace";
import { Button, Checkbox, Select, Text, Input } from "@/shared/components/ui";

import { LightAuthFrame } from "./LightAuthFrame";
import { hasErrors, mapAuthServerErrors, validateSignUp, type Errors, type SignUpField } from "./lib/auth-form";

/* All four roles are shown, but only Patient can be created here. Choosing another role shows
why and nothing is sent. The server accepts only "patient" anyway, so this is a courtesy,
not the check. */
const roleOptions = USER_ROLES.map((value) => ({ label: ROLE_LABELS[value], value }));

export function SignUpScreen() {
  const { status, user, signUp } = useAuth();
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<UserRole>("patient");
  const roleNotice = restrictedRoleMessage(role);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors<SignUpField>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  // Set once this screen's own submit succeeds, so the "already signed in" redirect below doesn't race it.
  const navigated = useRef(false);

  const values = { fullName, email, password, confirm, agreed };
  // After the first submit, fields re-check as the patient types; server errors show until that field is edited.
  const errors: Errors<SignUpField> = { ...(tried ? validateSignUp(values) : {}), ...serverErrors };

  function edit<T>(field: SignUpField, set: (value: T) => void) {
    return (value: T) => {
      set(value);
      if (serverErrors[field]) setServerErrors(({ [field]: _gone, ...rest }) => rest);
    };
  }

  useEffect(() => {
    if (status === "signedIn" && user && !navigated.current) router.replace(workspacePath(user.role));
  }, [status, user]);

  async function submit() {
    if (inFlight.current) return;
    if (!isPublicSignupRole(role)) {
      setMessage(roleNotice);
      return;
    }
    setTried(true);
    setServerErrors({});
    if (hasErrors(validateSignUp(values))) {
      setMessage(null);
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setMessage(null);
    try {
      const account = await signUp({ fullName, email, password, confirmPassword: confirm, role });
      navigated.current = true;
      // A new patient has a login but no patient record yet: set it up first (plan 28).
      router.replace(account.role === "patient" ? "/patient/setup" : workspacePath(account.role));
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_TAKEN") {
        setServerErrors({ email: "An account with this email already exists. Sign in instead." });
      } else if (error instanceof ApiError && error.code === "VALIDATION_ERROR" && error.details.length > 0) {
        const mapped = mapAuthServerErrors(error.details);
        setServerErrors(mapped);
        setMessage(hasErrors(mapped) ? "Check the highlighted fields." : error.message);
      } else if (error instanceof ApiError && error.code === "NETWORK") {
        setMessage("Could not reach the clinic. Check your connection and try again.");
      } else {
        setMessage(error instanceof ApiError ? error.message : "Could not create the account");
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <LightAuthFrame
      title="Create Your Account"
      subtitle="Join AgentDesk and take control of your healthcare journey."
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    >
      <Input
        tone="light"
        label="Name"
        icon="user"
        placeholder="Enter your name"
        value={fullName}
        onChangeText={edit("fullName", setFullName)}
        error={errors.fullName}
        autoComplete="name"
        textContentType="name"
        disabled={submitting}
      />
      <Input
        tone="light"
        label="Email"
        icon="mail"
        placeholder="Enter your email"
        value={email}
        onChangeText={edit("email", setEmail)}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        disabled={submitting}
      />
      <Input
        tone="light"
        label="Password"
        icon="lock"
        placeholder="At least 8 characters"
        secure
        value={password}
        onChangeText={edit("password", setPassword)}
        error={errors.password}
        autoComplete="new-password"
        textContentType="newPassword"
        disabled={submitting}
      />
      <Input
        tone="light"
        label="Confirm password"
        icon="lock"
        placeholder="Confirm password"
        secure
        value={confirm}
        onChangeText={edit("confirm", setConfirm)}
        error={errors.confirm}
        autoComplete="new-password"
        textContentType="newPassword"
        disabled={submitting}
        onSubmitEditing={() => {
          void submit();
        }}
      />
      <Select
        tone="light"
        label="Select Role"
        icon="users"
        value={role}
        options={roleOptions}
        onChange={(next) => {
          setRole(next);
          setMessage(null);
        }}
        disabled={submitting}
      />
      {roleNotice ? (
        <Text accessibilityLiveRegion="polite" variant="body-sm" tone="lightMuted">
          {roleNotice}
        </Text>
      ) : null}
      <View className="gap-1">
        <Checkbox
          tone="light"
          checked={agreed}
          onChange={edit("agreed", setAgreed)}
          disabled={submitting}
          accessibilityLabel="Agree to Terms and Privacy"
          label={
            <>
              I agree to the{" "}
              <Text variant="body" tone="lightAccent">
                Terms
              </Text>{" "}
              and{" "}
              <Text variant="body" tone="lightAccent">
                Privacy Policy
              </Text>
            </>
          }
        />
        {errors.agreed ? (
          <Text variant="caption" tone="lightDanger">
            {errors.agreed}
          </Text>
        ) : null}
      </View>
      {message ? (
        <Text accessibilityLiveRegion="polite" variant="body-sm" tone="lightDanger">
          {message}
        </Text>
      ) : null}
      <Button
        title="Create Account"
        variant="light"
        size="lg"
        className="h-14"
        loading={submitting}
        disabled={submitting}
        onPress={() => void submit()}
      />
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Sign in"
        disabled={submitting}
        onPress={() => router.replace("/sign-in")}
        className="min-h-11 items-center justify-center"
      >
        <Text variant="body-sm" tone="lightMuted">
          Already have an account?{" "}
          <Text variant="body-sm" tone="lightAccent" className="font-inter-semibold">
            Sign In
          </Text>
        </Text>
      </Pressable>
    </LightAuthFrame>
  );
}
