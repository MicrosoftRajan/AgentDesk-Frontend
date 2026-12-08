import { useEffect, useRef, useState } from "react";
import { Pressable } from "react-native";
import { router } from "expo-router";

import { ApiError } from "@/shared/api/client";
import { useAuth } from "@/shared/auth/AuthProvider";
import { workspacePath } from "@/shared/auth/workspace";
import { Button, Text, Input } from "@/shared/components/ui";

import { LightAuthFrame } from "./LightAuthFrame";
import { hasErrors, validateSignIn } from "./lib/auth-form";

/* Wrong credentials never say which field was wrong. */
function signInMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === "NETWORK") return "Could not reach the clinic. Check your connection and try again.";
    return error.message;
  }
  return "Could not sign in";
}

export function SignInScreen() {
  const { status, user, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // State updates are async; the ref stops a fast double tap or Enter + click sending twice.
  const inFlight = useRef(false);
  // Set once this screen's own submit succeeds, so the "already signed in" redirect below doesn't race it.
  const navigated = useRef(false);

  const errors = tried ? validateSignIn({ email, password }) : {};

  useEffect(() => {
    if (status === "signedIn" && user && !navigated.current) router.replace(workspacePath(user.role));
  }, [status, user]);

  async function submit() {
    if (inFlight.current) return;
    setTried(true);
    if (hasErrors(validateSignIn({ email, password }))) {
      setMessage(null);
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setMessage(null);
    try {
      const account = await signIn(email, password);
      navigated.current = true;
      router.replace(workspacePath(account.role));
    } catch (error) {
      setMessage(signInMessage(error));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <LightAuthFrame
      title="Welcome Back"
      subtitle="Sign in to book and manage your visits."
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    >
      <Input
        tone="light"
        label="Email"
        icon="mail"
        placeholder="Enter your email"
        value={email}
        onChangeText={setEmail}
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
        placeholder="Enter your password"
        secure
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        autoComplete="password"
        textContentType="password"
        disabled={submitting}
        onSubmitEditing={() => {
          void submit();
        }}
      />
      {message ? (
        <Text accessibilityLiveRegion="polite" variant="body-sm" tone="lightDanger">
          {message}
        </Text>
      ) : null}
      <Button
        title="Sign In"
        variant="light"
        size="lg"
        className="h-14"
        loading={submitting}
        disabled={submitting}
        onPress={() => void submit()}
      />
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Create an account"
        disabled={submitting}
        onPress={() => router.replace("/sign-up")}
        className="min-h-11 items-center justify-center"
      >
        <Text variant="body-sm" tone="lightMuted">
          New here?{" "}
          <Text variant="body-sm" tone="lightAccent" className="font-inter-semibold">
            Create an account
          </Text>
        </Text>
      </Pressable>
    </LightAuthFrame>
  );
}
