import { View } from "react-native";

import {
  Skeleton,
  SkeletonAvatar,
  SkeletonBadge,
  SkeletonButton,
  SkeletonGroup,
  SkeletonIcon,
  SkeletonLine,
} from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

/* Patient-app skeletons (plan 60). Each copies the container, padding, avatar and row sizes of the
   real component named in its comment, so content drops in without the layout moving. They are
   shown only while a hook's first load runs (`status === "loading"`), never during a live refresh. */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The bordered list the visit, activity and notification rows sit in. */
const listBox = "overflow-hidden rounded-xl border border-border bg-surface native:corner-squircle";
/** The bordered feature card (upcoming visit, visit details, prescription, record). */
const cardBox = "rounded-xl border border-border bg-surface p-5 native:corner-squircle";

/** `MyVisitsScreen` VisitRow: avatar sm, name + caption, status badge, chevron (`p-4 gap-3`). */
export function VisitListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <SkeletonGroup label="Loading your visits" className={listBox}>
      {range(rows).map((i) => (
        <View key={i} className={cn("flex-row items-center gap-3 p-4", i > 0 && "border-t border-border")}>
          <SkeletonAvatar size="sm" />
          <View className="min-w-0 flex-1 gap-0.5">
            <SkeletonLine variant="label" className="w-2/5" />
            <SkeletonLine variant="caption" className="w-3/5" />
          </View>
          <SkeletonBadge />
          <SkeletonIcon />
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** `RecentActivityList` row: size-9 icon circle, title + caption, status badge (`p-4 gap-3`). */
export function ActivityListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <SkeletonGroup label="Loading recent activity" className={listBox}>
      {range(rows).map((i) => (
        <View key={i} className={cn("flex-row items-center gap-3 p-4", i > 0 && "border-t border-border")}>
          <Skeleton circle className="size-9 shrink-0" />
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

/** `NotificationsScreen` row: size-10 icon, title, message, time (`items-start p-4 gap-3`). */
export function NotificationListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <SkeletonGroup label="Loading notifications" className={listBox}>
      {range(rows).map((i) => (
        <View key={i} className={cn("flex-row items-start gap-3 p-4", i > 0 && "border-t border-border")}>
          <Skeleton circle className="size-10 shrink-0" />
          <View className="min-w-0 flex-1 gap-0.5">
            <SkeletonLine variant="label" className="w-2/5" />
            <SkeletonLine variant="body-sm" className="w-4/5" />
            <SkeletonLine variant="caption" className="w-1/4" />
          </View>
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** `UpcomingAppointmentCard`: avatar md + name + specialty + badge, the facts block, three md buttons. */
export function UpcomingCardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <SkeletonGroup label="Loading your upcoming appointment" className={cn("gap-5", cardBox)}>
      <View className="flex-row items-start gap-4">
        <SkeletonAvatar size="md" />
        <View className="min-w-0 flex-1 gap-0.5">
          <SkeletonLine variant="h4" className="w-1/2" />
          <SkeletonLine variant="body-sm" className="w-1/3" />
        </View>
        <SkeletonBadge className="w-24" />
      </View>
      <FactsBlock lines={2} />
      <View className={compact ? "gap-2" : "flex-row flex-wrap items-center gap-3"}>
        <SkeletonButton size="md" className={compact ? "w-full" : "w-32"} />
        <SkeletonButton size="md" className={compact ? "w-full" : "w-32"} />
        <SkeletonButton size="md" className={compact ? "w-full" : "w-20"} />
      </View>
    </SkeletonGroup>
  );
}

/** The `rounded-lg bg-canvas-subtle p-4 gap-3` block of icon lines inside visit cards. */
function FactsBlock({ lines }: { lines: number }) {
  return (
    <View className="native:corner-squircle gap-3 rounded-lg bg-canvas-subtle p-4">
      {range(lines).map((i) => (
        <View key={i} className="flex-row items-center gap-3">
          <SkeletonIcon size="md" circle />
          <SkeletonLine variant={i === 0 ? "label" : "body-sm"} className={i === 0 ? "w-2/5" : "w-3/5"} />
        </View>
      ))}
    </View>
  );
}

/** Dashboard `DoctorCard`: avatar sm + name + specialty, caption + fee, two sm buttons (`p-4 gap-4`). */
export function DoctorCardSkeleton({ className }: { className?: string }) {
  return (
    <View className={cn("native:corner-squircle gap-4 rounded-lg border border-border bg-surface p-4", className)}>
      <View className="flex-row items-center gap-3">
        <SkeletonAvatar size="sm" />
        <View className="min-w-0 flex-1">
          <SkeletonLine variant="label" className="w-3/5" />
          <SkeletonLine variant="body-sm" className="w-2/5" />
        </View>
      </View>
      <View className="gap-1">
        <SkeletonLine variant="caption" className="w-4/5" />
        <SkeletonLine variant="body-sm" className="w-1/3" />
      </View>
      <View className="flex-row gap-2">
        <SkeletonButton size="sm" className="flex-1" />
        <SkeletonButton size="sm" className="flex-1" />
      </View>
    </View>
  );
}

/** `DoctorDirectoryCard`: centred avatar lg, name, specialty, qualification, then experience + fee. */
export function DoctorDirectoryCardSkeleton({ className }: { className?: string }) {
  return (
    <View className={cn("native:corner-squircle items-center rounded-lg border border-border bg-surface px-4 pb-4 pt-6 shadow-card", className)}>
      <SkeletonAvatar size="lg" />
      <SkeletonLine variant="h4" className="mt-3 w-3/4" />
      <SkeletonLine variant="body-sm" className="w-1/2" />
      <SkeletonLine variant="caption" className="w-2/5" />
      <View className="mt-4 w-full flex-row items-center justify-between gap-2">
        <SkeletonLine variant="caption" className="w-1/3" />
        <SkeletonLine variant="label" className="w-1/4" />
      </View>
    </View>
  );
}

/** Find doctors grid while the directory loads: four cards that wrap like the real grid. */
export function DoctorDirectorySkeleton({ gap }: { gap: number }) {
  return (
    <SkeletonGroup label="Loading doctors" className="flex-row flex-wrap" style={{ gap }}>
      {range(4).map((i) => (
        <DoctorDirectoryCardSkeleton key={i} className="min-w-[156px] flex-1" />
      ))}
    </SkeletonGroup>
  );
}

/**
 * `DoctorBookingScreen` ProfileHero, drawn on a neutral surface (a skeleton never borrows the accent):
 * two h-8 pills, the h2 name and details line, avatar lg (`rounded-2xl p-5 gap-5`).
 */
export function BookingHeroSkeleton() {
  return (
    <SkeletonGroup
      label="Loading doctor profile"
      className="native:corner-squircle gap-5 overflow-hidden rounded-2xl border border-border bg-surface p-5"
    >
      <View className="flex-row gap-2">
        <Skeleton radius="full" className="h-8 w-28" />
        <Skeleton radius="full" className="h-8 w-24" />
      </View>
      <View className="flex-row items-end gap-4">
        <View className="min-w-0 flex-1 gap-1">
          <SkeletonLine variant="h2" className="w-3/5" />
          <SkeletonLine variant="body-sm" className="w-2/5" />
        </View>
        <SkeletonAvatar size="lg" />
      </View>
    </SkeletonGroup>
  );
}

/** `AppointmentDetailsScreen` while the visit loads: title + badge, then the doctor card with facts. */
export function VisitDetailsSkeleton() {
  return (
    <SkeletonGroup label="Loading visit" className="mx-auto w-full max-w-[760px] gap-6 px-5 py-8">
      <View className="flex-row items-center justify-between gap-3">
        <SkeletonLine variant="h3" className="w-40" />
        <SkeletonBadge className="w-24" />
      </View>
      <View className={cn("gap-5", cardBox)}>
        <View className="flex-row items-center gap-4">
          <SkeletonAvatar size="md" />
          <View className="min-w-0 flex-1 gap-0.5">
            <SkeletonLine variant="h4" className="w-1/2" />
            <SkeletonLine variant="body-sm" className="w-1/3" />
          </View>
        </View>
        <FactsBlock lines={2} />
      </View>
    </SkeletonGroup>
  );
}

/** The prescription block's medicine rows inside its card, while the visit's prescription loads. */
export function MedicineRowsSkeleton() {
  return (
    <SkeletonGroup label="Loading prescription" className="gap-2">
      {range(2).map((i) => (
        <View key={i} className="native:corner-squircle gap-0.5 rounded-lg bg-canvas-subtle p-3">
          <SkeletonLine variant="label" className="w-2/5" />
          <SkeletonLine variant="caption" className="w-3/5" />
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** `PrescriptionCard`: avatar md + doctor, visit line + saved caption, medicine rows, a text button. */
export function PrescriptionListSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <SkeletonGroup label="Loading prescriptions" className="gap-3">
      {range(cards).map((i) => (
        <View key={i} className={cn("gap-4", cardBox)}>
          <View className="flex-row items-center gap-4">
            <SkeletonAvatar size="md" />
            <View className="min-w-0 flex-1 gap-0.5">
              <SkeletonLine variant="label" className="w-1/2" />
              <SkeletonLine variant="body-sm" className="w-1/3" />
            </View>
          </View>
          <View className="gap-0.5">
            <SkeletonLine variant="body-sm" className="w-3/5" />
            <SkeletonLine variant="caption" className="w-1/4" />
          </View>
          <View className="native:corner-squircle gap-0.5 rounded-lg bg-canvas-subtle p-3">
            <SkeletonLine variant="label" className="w-2/5" />
            <SkeletonLine variant="caption" className="w-3/5" />
          </View>
          <SkeletonButton size="sm" className="w-24" />
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** `RecordsScreen` card: title + meta + type badge, uploaded caption, sm buttons (`p-5 gap-3`). */
export function RecordListSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <SkeletonGroup label="Loading records" className="gap-3">
      {range(cards).map((i) => (
        <View key={i} className={cn("gap-3", cardBox)}>
          <View className="flex-row items-start justify-between gap-3">
            <View className="min-w-0 flex-1 gap-0.5">
              <SkeletonLine variant="label" className="w-1/2" />
              <SkeletonLine variant="caption" className="w-3/4" />
            </View>
            <SkeletonBadge className="w-14" />
          </View>
          <SkeletonLine variant="caption" className="w-1/3" />
          <SkeletonButton size="sm" className="w-20" />
        </View>
      ))}
    </SkeletonGroup>
  );
}

/** `PatientProfileScreen` details: the h4 header with Edit, then six label/value rows (`px-4 py-3.5`). */
export function ProfileDetailsSkeleton() {
  return (
    <SkeletonGroup label="Loading your details" className="gap-3">
      <View className="flex-row items-center justify-between">
        <SkeletonLine variant="h4" className="w-32" />
        <SkeletonButton size="sm" className="w-14" />
      </View>
      <View className="native:corner-squircle overflow-hidden rounded-lg border border-border bg-surface">
        {range(6).map((i) => (
          <View key={i} className={cn("flex-row items-start justify-between gap-4 px-4 py-3.5", i > 0 && "border-t border-border")}>
            <SkeletonLine variant="body-sm" className="w-1/4" />
            <SkeletonLine variant="body-sm" className="w-2/5" />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** `PatientDetailsForm` while the record loads: labelled h-12 fields (`gap-6`), then the lg button. */
export function ProfileFormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <SkeletonGroup label="Loading your details" className="gap-6">
      {range(fields).map((i) => (
        <View key={i} className="gap-2">
          <SkeletonLine variant="label" className="w-1/4" />
          <Skeleton radius="md" className="h-12 w-full" />
        </View>
      ))}
      <SkeletonButton size="lg" className="w-full" />
    </SkeletonGroup>
  );
}
