import { tokens } from "@agentdesk/design-tokens";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { useThemeColor } from "@/shared/hooks/useThemeColor";

import { PhoneIcon } from "./PhoneIcon";

export type SearchPillProps = {
  placeholder: string;
  accessibilityLabel: string;
  /** Called with the trimmed text ("" when empty) on submit or on the search button. */
  onSubmit: (query: string) => void;
};

/** Plan 69: the rounded phone search field. It only collects text; the screen decides where it goes. */
export function SearchPill({ placeholder, accessibilityLabel, onSubmit }: SearchPillProps) {
  const [q, setQ] = useState("");
  const placeholderColor = useThemeColor("text-tertiary");
  const submit = () => onSubmit(q.trim());

  return (
    <View
      className="h-13 flex-row items-center rounded-full border border-border bg-surface pl-5 pr-1"
      style={{ boxShadow: tokens.shadow.card }}
    >
      <TextInput
        accessibilityLabel={accessibilityLabel}
        placeholder={placeholder}
        placeholderTextColor={placeholderColor}
        value={q}
        onChangeText={setQ}
        onSubmitEditing={submit}
        returnKeyType="search"
        textAlignVertical="center"
        style={{ includeFontPadding: false, paddingVertical: 0 }}
        className="h-full flex-1 font-inter text-body text-text"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search"
        onPress={submit}
        className="size-11 items-center justify-center rounded-full active:bg-surface-secondary"
      >
        <PhoneIcon name="search" tone="secondary" />
      </Pressable>
    </View>
  );
}
