import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import {
  Button,
  Card,
  Checkbox,
  Divider,
  GlassBackground,
  Input,
  Select,
  SocialButton,
  Text,
  Textarea,
  type FieldTone,
} from "@/shared/components/ui";

const choices = [
  { label: "Option one", value: "one" },
  { label: "Option two", value: "two" },
  { label: "Option three", value: "three" },
] as const;

type Choice = (typeof choices)[number]["value"];

function DefaultFields() {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [note, setNote] = useState("");
  return (
    <Card className="gap-5">
      <Input label="With hint" icon="search" placeholder="Search" hint="Hints sit under the field in caption size." />
      <Select label="Select" value={choice} options={choices} onChange={setChoice} placeholder="Choose one" />
      <Textarea
        label="Textarea"
        placeholder="Type a longer note"
        value={note}
        onChangeText={setNote}
        maxLength={200}
        showCount
      />
      <Textarea label="Textarea · error" defaultValue="Too short" error="Add a little more detail" />
    </Card>
  );
}

import { Group, Section } from "./Section";

function GlassPanel({ children }: { children: ReactNode }) {
  return <View className="gap-5 overflow-hidden rounded-2xl p-5 native:corner-squircle">{children}</View>;
}

function SignUpDemo() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);

  return (
    <GlassPanel>
      <GlassBackground />
      <Input
        tone="glass"
        label="Email"
        icon="mail"
        placeholder="Enter your email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <Input
        tone="glass"
        label="Password"
        icon="lock"
        placeholder="Enter your password"
        secure
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Input
        tone="glass"
        label="Confirm password"
        icon="lock"
        placeholder="Confirm password"
        secure
        value={confirm}
        onChangeText={setConfirm}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Checkbox
        tone="glass"
        checked={agreed}
        onChange={setAgreed}
        accessibilityLabel="Agree to Terms and Privacy"
        label={
          <>
            Agree to{" "}
            <Text variant="body" tone="glass">
              Terms & Privacy
            </Text>
          </>
        }
      />
      <Button title="Sign up" variant="hero" size="lg" onPress={() => {}} />
      <Divider tone="glass" label="Or" />
      <View className="flex-row gap-3">
        <SocialButton provider="google" className="flex-1" onPress={() => {}} />
        <SocialButton provider="apple" className="flex-1" onPress={() => {}} />
      </View>
    </GlassPanel>
  );
}

function FieldStates({ tone }: { tone: FieldTone }) {
  return (
    <>
      <Input tone={tone} label="Empty" icon="mail" placeholder="Enter your email" />
      <Input tone={tone} label="Filled" icon="mail" defaultValue="name@example.com" />
      <Input tone={tone} label="Error" icon="mail" defaultValue="name@example" error="Enter a full email address" />
      <Input tone={tone} label="Disabled" icon="lock" placeholder="Password" secure disabled />
    </>
  );
}

export function FormsSection({ onLayout }: { onLayout?: (e: LayoutChangeEvent) => void }) {
  const [checks, setChecks] = useState({ glassOn: true, glassOff: false, defaultOn: true, defaultOff: false });
  const toggle = (key: keyof typeof checks) => (value: boolean) => setChecks((c) => ({ ...c, [key]: value }));

  return (
    <Section
      title="Forms"
      description="Inputs are 48 tall with radius 12; the border turns accent on focus and danger on error. Sign-in and sign-up use the glass tone; every other form uses the default tone."
      onLayout={onLayout}
    >
      <Group title="Sign-up form · glass">
        <SignUpDemo />
      </Group>

      <Group title="Input states · glass">
        <GlassPanel>
          <GlassBackground />
          <FieldStates tone="glass" />
        </GlassPanel>
      </Group>

      <Group title="Input states · default">
        <Card className="gap-5">
          <FieldStates tone="default" />
        </Card>
      </Group>

      <Group title="Select and Textarea · default">
        <DefaultFields />
      </Group>

      <Group title="Hero button · auth only">
        <GlassPanel>
          <GlassBackground />
          <Button title="Sign in" variant="hero" size="lg" />
          <Button title="Signing in" variant="hero" size="lg" loading />
          <Button title="Disabled" variant="hero" size="lg" disabled />
        </GlassPanel>
      </Group>

      <Group title="Checkbox and Divider">
        <GlassPanel>
          <GlassBackground />
          <Checkbox tone="glass" label="Checked" checked={checks.glassOn} onChange={toggle("glassOn")} />
          <Checkbox tone="glass" label="Unchecked" checked={checks.glassOff} onChange={toggle("glassOff")} />
          <Divider tone="glass" label="Or" />
        </GlassPanel>
        <Card className="gap-5">
          <Checkbox label="Checked" checked={checks.defaultOn} onChange={toggle("defaultOn")} />
          <Checkbox label="Unchecked" checked={checks.defaultOff} onChange={toggle("defaultOff")} />
          <Divider label="Or" />
          <Divider />
        </Card>
      </Group>
    </Section>
  );
}
