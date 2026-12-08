import { View } from "react-native";

import { SkeletonAvatar, SkeletonBadge, SkeletonCard, SkeletonGroup, SkeletonLine } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

/* Staff detail-screen skeletons (plan 60). They replace the old "one bar + one tall block" with the
   real structure: page header, then the header card (avatar row + facts block), then a section shell. */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/**
 * The record header card: `Card outline padding=lg gap-5`, avatar + name + badges, then the
 * `rounded-lg bg-canvas-subtle p-4` facts block. As in PatientRecordScreen and DoctorRecordScreen.
 */
export function RecordHeaderSkeleton({ avatar = "lg", facts = 4 }: { avatar?: "lg" | "md" | null; facts?: number }) {
  return (
    <SkeletonCard padding="lg" className="gap-5">
      <View className="flex-row items-center gap-4">
        {avatar ? <SkeletonAvatar size={avatar} /> : null}
        <View className="min-w-0 flex-1 gap-1">
          <SkeletonLine variant="h4" className="w-1/2" />
          <View className="flex-row gap-2">
            <SkeletonBadge className="w-24" />
            <SkeletonBadge className="w-32" />
          </View>
        </View>
      </View>
      {facts > 0 ? (
        <View className="native:corner-squircle gap-3 rounded-lg bg-canvas-subtle p-4">
          {range(facts).map((i) => (
            <SkeletonLine key={i} variant="body-sm" className={i % 2 ? "w-1/2" : "w-3/4"} />
          ))}
        </View>
      ) : null}
    </SkeletonCard>
  );
}

/** A `SectionCard` shell (header `px-5 py-4`, hairline) with simple two-line rows. */
function SectionShellSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <SkeletonCard padding="none" className="min-w-0">
      <View className="gap-0.5 border-b border-border px-5 py-4">
        <SkeletonLine variant="label" className="w-32" />
        <SkeletonLine variant="caption" className="w-48" />
      </View>
      {range(rows).map((i) => (
        <View key={i} className={cn("gap-0.5 px-5 py-3", i > 0 && "border-t border-border")}>
          <SkeletonLine variant="body-sm" className="w-1/2" />
          <SkeletonLine variant="caption" className="w-1/3" />
        </View>
      ))}
    </SkeletonCard>
  );
}

/**
 * A whole staff detail screen while its record loads.
 * - `record`: avatar header with facts (patient, doctor, staff member).
 * - `appointment` / `request`: no avatar; the summary card plus a section below.
 * `pad` is the screen's own container class, so the skeleton sits exactly where the content will.
 */
export function DetailScreenSkeleton({
  pad,
  variant,
  avatar = "lg",
  label,
}: {
  pad: string;
  variant: "record" | "appointment" | "request";
  avatar?: "lg" | "md";
  label: string;
}) {
  return (
    <SkeletonGroup label={label} className={pad}>
      <SkeletonLine variant="h3" className="w-40" />
      {variant === "record" ? (
        <RecordHeaderSkeleton avatar={avatar} facts={4} />
      ) : (
        <RecordHeaderSkeleton avatar={null} facts={variant === "appointment" ? 4 : 3} />
      )}
      <SectionShellSkeleton rows={variant === "request" ? 2 : 3} />
    </SkeletonGroup>
  );
}
