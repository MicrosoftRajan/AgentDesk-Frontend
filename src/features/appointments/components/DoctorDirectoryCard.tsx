import { Pressable, View } from "react-native";

import { Avatar, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import type { DoctorView } from "@/features/patients/api/types";
import { formatFee } from "@/features/patients/lib/layout";

import { doctorCardLabel, experienceLabel } from "../lib/directory";
import { FavouriteButton } from "./FavouriteButton";

export type DoctorDirectoryCardProps = {
  doctor: DoctorView;
  selected: boolean;
  onSelect: () => void;
  favourite: boolean;
  /** Undefined hides the heart (favourites not loaded, or unavailable). */
  onToggleFavourite?: () => void;
  favouritePending?: boolean;
  className?: string;
};

/**
 * One doctor in the Find Doctors grid (plan 54). Only what the API has: photo or initials, name,
 * specialty, qualification, experience and fee. No ratings or reviews exist, so none are shown.
 * Tapping selects the card (blue, the accent token); the heart is a separate button beside it,
 * so selection and favourite stay independent.
 */
export function DoctorDirectoryCard({
  doctor,
  selected,
  onSelect,
  favourite,
  onToggleFavourite,
  favouritePending,
  className,
}: DoctorDirectoryCardProps) {
  const fee = formatFee(doctor.consultationFee);
  const tone = selected ? "onAccent" : undefined;
  return (
    <View
      className={cn(
        "relative rounded-lg border shadow-card native:corner-squircle web:transition-colors",
        selected ? "border-accent bg-accent" : "border-border bg-surface",
        className,
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={doctorCardLabel(doctor, fee)}
        accessibilityHint={selected ? "Selected. Tap again to clear." : "Selects this doctor"}
        accessibilityState={{ selected }}
        aria-selected={selected}
        onPress={onSelect}
        className={cn(
          "items-center rounded-lg px-4 pb-4 pt-6",
          "web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-accent",
          !selected && "web:hover:bg-surface-secondary active:bg-surface-secondary",
        )}
      >
        <Avatar name={doctor.fullName} src={doctor.avatarUrl ?? undefined} size="lg" />
        <Text variant="h4" tone={tone} numberOfLines={2 /* plan 72 F3: phones only; the website keeps 1 */} className="mt-3 w-full text-center">
          {doctor.fullName}
        </Text>
        <Text variant="body-sm" tone={selected ? "onAccent" : "secondary"} numberOfLines={1} className={cn("w-full text-center", selected && "opacity-90")}>
          {doctor.specialization}
        </Text>
        {/* The line is always there (blank without a qualification) so cards in a row line up. */}
        <Text variant="caption" tone={selected ? "onAccent" : "tertiary"} numberOfLines={1} className={cn("w-full text-center", selected && "opacity-80")}>
          {doctor.qualification || " "}
        </Text>
        <View className="mt-4 w-full flex-row items-center justify-between gap-2">
          <Text variant="caption" tone={selected ? "onAccent" : "secondary"} numberOfLines={1}>
            {experienceLabel(doctor.experienceYears)}
          </Text>
          <Text variant="label" tone={tone} className="font-inter-semibold" numberOfLines={1}>
            {fee}
          </Text>
        </View>
      </Pressable>
      {onToggleFavourite ? (
        <View className="absolute right-2 top-2">
          <FavouriteButton
            active={favourite}
            onToggle={onToggleFavourite}
            disabled={favouritePending}
            tone={selected ? "onAccent" : "default"}
          />
        </View>
      ) : null}
    </View>
  );
}
