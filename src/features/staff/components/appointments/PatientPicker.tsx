import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { Avatar, Button, Input, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import type { PatientSummary } from "../../api/types";
import { MIN_SEARCH, usePatientSearch } from "../../hooks/useStaffAppointments";

export type PickedPatient = Pick<PatientSummary, "id" | "fullName">;

/** Search the clinic's patients by name or phone (server search) and pick one. */
export function PatientPicker({
  value,
  onChange,
  label = "Patient",
}: {
  value: PickedPatient | null;
  onChange: (patient: PickedPatient | null) => void;
  label?: string;
}) {
  const [text, setText] = useState("");
  const search = usePatientSearch(text);

  if (value) {
    return (
      <View className="gap-2">
        <Text variant="label">{label}</Text>
        <View className="flex-row items-center gap-3 rounded-lg border border-border bg-surface p-3 native:corner-squircle">
          <Avatar name={value.fullName} seed={value.id} size="sm" />
          <Text variant="body" numberOfLines={1} className="min-w-0 flex-1 font-inter-medium">
            {value.fullName}
          </Text>
          <Button
            title="Change"
            variant="text"
            size="sm"
            onPress={() => {
              setText("");
              onChange(null);
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View className="gap-2">
      <Input
        label={label}
        icon="search"
        placeholder="Search by name or phone"
        value={text}
        onChangeText={setText}
        autoCorrect={false}
        autoCapitalize="none"
        hint={text.trim().length > 0 && text.trim().length < MIN_SEARCH ? `Type at least ${MIN_SEARCH} characters` : undefined}
        error={search.status === "error" ? search.error.message : undefined}
      />
      {search.status === "loading" && search.results.length === 0 ? (
        <View className="flex-row items-center gap-2 px-1">
          <ActivityIndicator size="small" />
          <Text variant="body-sm" tone="secondary">
            Searching…
          </Text>
        </View>
      ) : null}
      {search.status === "ready" && search.results.length === 0 ? (
        <Text variant="body-sm" tone="secondary" className="px-1">
          No patients match “{text.trim()}”.
        </Text>
      ) : null}
      {search.results.length > 0 ? (
        <View accessibilityRole="list" className="overflow-hidden rounded-lg border border-border bg-surface native:corner-squircle">
          {search.results.map((p, i) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={`Choose ${p.fullName}`}
              onPress={() => onChange({ id: p.id, fullName: p.fullName })}
              className={cn(
                "flex-row items-center gap-3 px-4 py-3 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary",
                i > 0 && "border-t border-border",
              )}
            >
              <Avatar name={p.fullName} seed={p.id} size="sm" />
              <View className="min-w-0 flex-1">
                <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                  {p.fullName}
                </Text>
                <Text variant="caption" numberOfLines={1}>
                  {p.phone}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
