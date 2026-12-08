import { View } from "react-native";

import { Avatar, Button, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import type { DoctorView } from "../../api/types";
import { formatFee } from "../../lib/layout";

export type DoctorCardProps = {
  doctor: DoctorView;
  onViewProfile: (doctor: DoctorView) => void;
  onBook: (doctor: DoctorView) => void;
  /** Fixed width for horizontal scrolling on phones. */
  fixedWidth?: boolean;
  className?: string;
};

/**
 * One clinic doctor, exactly as the API describes them. The API has no photos, ratings, or
 * per-card availability, so the card shows initials and none of those.
 */
export function DoctorCard({ doctor, onViewProfile, onBook, fixedWidth, className }: DoctorCardProps) {
  const years = doctor.experienceYears === 1 ? "1 yr" : `${doctor.experienceYears} yrs`;
  return (
    <View
      className={cn(
        "gap-4 rounded-lg border border-border bg-surface p-4 native:corner-squircle",
        fixedWidth && "w-68",
        className,
      )}
    >
      <View className="flex-row items-center gap-3">
        <Avatar name={doctor.fullName} size="sm" />
        <View className="min-w-0 flex-1">
          <Text variant="label" className="font-inter-semibold" numberOfLines={1}>
            {doctor.fullName}
          </Text>
          <Text variant="body-sm" tone="secondary" numberOfLines={1}>
            {doctor.specialization}
          </Text>
        </View>
      </View>
      <View className="gap-1">
        <Text variant="caption" numberOfLines={1}>
          {`${doctor.qualification} · ${years} experience`}
        </Text>
        <Text variant="body-sm">
          <Text variant="body-sm" className="font-inter-semibold">
            {formatFee(doctor.consultationFee)}
          </Text>
          <Text variant="body-sm" tone="secondary">
            {" "}
            consultation
          </Text>
        </Text>
      </View>
      <View className="flex-row gap-2">
        <Button
          title="View Profile"
          variant="outline"
          size="sm"
          className="flex-1"
          accessibilityLabel={`View profile of ${doctor.fullName}`}
          onPress={() => onViewProfile(doctor)}
        />
        <Button
          title="Book"
          size="sm"
          className="flex-1"
          accessibilityLabel={`Book an appointment with ${doctor.fullName}`}
          onPress={() => onBook(doctor)}
        />
      </View>
    </View>
  );
}
