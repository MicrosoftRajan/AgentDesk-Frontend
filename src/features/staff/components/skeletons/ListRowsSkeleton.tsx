import { View, useWindowDimensions } from "react-native";

import { SkeletonAvatar, SkeletonBadge, SkeletonGroup, SkeletonIcon, SkeletonLine } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { BREAKPOINTS } from "../../../patients/lib/layout";

/* Staff list skeletons (plan 60). Each mirrors a real list's row classes, so the section keeps its
   height when rows arrive. Shown only while a section's first load is running (`SectionBody`). */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The grey column-header strip the wide tables draw (`px-5 py-2`, one caption line). */
function HeaderStrip() {
  return (
    <View className="border-b border-border bg-surface-secondary px-5 py-2">
      <View className="h-4" />
    </View>
  );
}

function Chevron() {
  return <SkeletonIcon />;
}

/**
 * `AppointmentList`: the wide table (When w-44 · Patient · Doctor · Status w-28 · chevron) or the
 * phone cards (patient + status, then a when line). `wide` defaults to the list's own breakpoint.
 */
export function AppointmentRowsSkeleton({
  wide,
  showDoctor = true,
  chevron = true,
  rows = 4,
  label = "Loading appointments",
}: {
  wide?: boolean;
  showDoctor?: boolean;
  chevron?: boolean;
  rows?: number;
  label?: string;
}) {
  const desktop = useWindowDimensions().width >= BREAKPOINTS.desktop;
  if (!(wide ?? desktop)) {
    return (
      <SkeletonGroup label={label}>
        {range(rows).map((i) => (
          <View key={i} className={cn("gap-1.5 px-5 py-3.5", i > 0 && "border-t border-border")}>
            <View className="flex-row items-center gap-3">
              <View className="min-w-0 flex-1">
                <SkeletonLine variant="label" className="w-2/5" />
              </View>
              <SkeletonBadge />
            </View>
            <SkeletonLine variant="body-sm" className="w-3/5" />
          </View>
        ))}
      </SkeletonGroup>
    );
  }
  return (
    <SkeletonGroup label={label}>
      <HeaderStrip />
      {range(rows).map((i) => (
        <View key={i} className={cn("flex-row items-center gap-4 px-5 py-3", i > 0 && "border-t border-border")}>
          <View className="w-44">
            <SkeletonLine variant="body-sm" className="w-32" />
          </View>
          <View className="min-w-0 flex-1">
            <SkeletonLine variant="body-sm" className="w-3/5" />
          </View>
          {showDoctor ? (
            <View className="min-w-0 flex-1">
              <SkeletonLine variant="body-sm" className="w-3/5" />
              <SkeletonLine variant="caption" className="w-2/5" />
            </View>
          ) : null}
          <View className="w-28">
            <SkeletonBadge />
          </View>
          {chevron ? <Chevron /> : null}
        </View>
      ))}
    </SkeletonGroup>
  );
}

export type PersonColumn = { className: string; badge?: boolean };

/**
 * Patient, doctor, staff and doctor's-patient rows: avatar sm + name + caption, then (wide only)
 * the table's extra columns, then an optional chevron. `gap` and columns copy the real row.
 */
export function PersonRowsSkeleton({
  rows = 4,
  wide = false,
  columns = [],
  trailingBadge = false,
  chevron = true,
  gap = 4,
  inset = 5,
  label,
}: {
  rows?: number;
  /** Wide tables add a header strip, widen the name column to flex-[2], and draw `columns`. */
  wide?: boolean;
  columns?: PersonColumn[];
  /** A badge after the name on phone rows (e.g. a doctor's Active badge). */
  trailingBadge?: boolean;
  chevron?: boolean;
  gap?: 3 | 4;
  /** Horizontal padding: 5 (px-5, staff tables) or 4 (px-4, the booking doctor picker). */
  inset?: 4 | 5;
  label: string;
}) {
  const table = wide && columns.length > 0;
  return (
    <SkeletonGroup label={label}>
      {table ? <HeaderStrip /> : null}
      {range(rows).map((i) => (
        <View
          key={i}
          className={cn(
            "flex-row items-center py-3",
            inset === 5 ? "px-5" : "px-4",
            gap === 4 ? "gap-4" : "gap-3",
            i > 0 && "border-t border-border",
          )}
        >
          <View className={cn("min-w-0 flex-row items-center gap-3", table ? "flex-[2]" : "flex-1")}>
            <SkeletonAvatar size="sm" />
            <View className="min-w-0 flex-1">
              <SkeletonLine variant="body-sm" className="w-1/2" />
              <SkeletonLine variant="caption" className="w-2/5" />
            </View>
          </View>
          {table
            ? columns.map((col, c) => (
                <View key={c} className={cn("min-w-0", col.className)}>
                  {col.badge ? <SkeletonBadge /> : <SkeletonLine variant="body-sm" className="w-3/5" />}
                </View>
              ))
            : trailingBadge
              ? <SkeletonBadge />
              : null}
          {chevron ? <Chevron /> : table ? <View className="w-5" /> : null}
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** `ChangeRequestRow`: label + caption lines, then the status badge (`px-5 py-4`, hairline below). */
export function RequestRowsSkeleton({ rows = 4, label = "Loading requests" }: { rows?: number; label?: string }) {
  return (
    <SkeletonGroup label={label}>
      {range(rows).map((i) => (
        <View key={i} className="flex-row items-center gap-3 border-b border-border px-5 py-4">
          <View className="min-w-0 flex-1 gap-0.5">
            <SkeletonLine variant="label" className="w-1/2" />
            <SkeletonLine variant="caption" className="w-3/4" />
          </View>
          <SkeletonBadge />
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** Label/value lines inside `p-5 gap-3`, as the doctor profile and staff member panels draw. */
export function DetailLinesSkeleton({ rows = 4, label = "Loading details" }: { rows?: number; label?: string }) {
  return (
    <SkeletonGroup label={label} className="gap-3 p-5">
      {range(rows).map((i) => (
        <View key={i} className="flex-row items-center justify-between gap-4">
          <SkeletonLine variant="body-sm" className="w-1/4" />
          <SkeletonLine variant="body-sm" className="w-2/5" />
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** The doctor's `VisitRows`: when + caption, then the status badge (`px-5 py-3 gap-3`, hairline between). */
export function VisitRowsSkeleton({ rows = 3, label = "Loading visits" }: { rows?: number; label?: string }) {
  return (
    <SkeletonGroup label={label}>
      {range(rows).map((i) => (
        <View key={i} className={cn("flex-row items-center gap-3 px-5 py-3", i > 0 && "border-t border-border")}>
          <View className="min-w-0 flex-1 gap-0.5">
            <SkeletonLine variant="body-sm" className="w-1/2" />
            <SkeletonLine variant="caption" className="w-1/3" />
          </View>
          <SkeletonBadge />
        </View>
      ))}
    </SkeletonGroup>
  );
}
