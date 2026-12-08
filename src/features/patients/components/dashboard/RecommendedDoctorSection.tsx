import { ScrollView, View } from "react-native";

import { EmptyState, SkeletonGroup } from "@/shared/components/ui";
import { DoctorCardSkeleton } from "../skeletons/PatientSkeletons";

import type { DoctorView } from "../../api/types";
import type { Remote } from "@/shared/hooks/useRemoteData";
import { DoctorCard } from "./DoctorCard";
import { SectionError } from "./SectionError";
import { Section, SectionHeader } from "./SectionHeader";

export type RecommendedDoctorSectionProps = {
  doctors: Remote<DoctorView[]>;
  /** carousel: phones (horizontal scroll). stack: right panel. grid: two per row. */
  arrangement: "carousel" | "stack" | "grid";
  onSeeAll: () => void;
  onViewProfile: (doctor: DoctorView) => void;
  onBook: (doctor: DoctorView) => void;
};

export function RecommendedDoctorSection({ doctors, arrangement, onSeeAll, ...cardActions }: RecommendedDoctorSectionProps) {
  const visible = arrangement === "stack" ? 3 : 6;
  return (
    <Section>
      <SectionHeader title="Doctors You Can Explore" action={{ label: "See all", onPress: onSeeAll }} />
      {doctors.status === "loading" ? (
        <SkeletonGroup label="Loading doctors">
          <Arranged
            arrangement={arrangement}
            items={[0, 1, 2]}
            render={(i) => (
              <DoctorCardSkeleton
                key={i}
                className={arrangement === "carousel" ? "w-68" : arrangement === "grid" ? "flex-1" : undefined}
              />
            )}
          />
        </SkeletonGroup>
      ) : doctors.status === "error" ? (
        <SectionError error={doctors.error} onRetry={doctors.reload} />
      ) : doctors.data.length === 0 ? (
        <View className="rounded-xl border border-border native:corner-squircle">
          <EmptyState
            icon="doctor"
            title="No doctors listed yet"
            description="When the clinic adds its doctors, you'll be able to explore them here."
          />
        </View>
      ) : (
        <Arranged
          arrangement={arrangement}
          items={doctors.data.slice(0, visible)}
          render={(doctor) => (
            <DoctorCard
              key={doctor.id}
              doctor={doctor}
              fixedWidth={arrangement === "carousel"}
              className={arrangement === "grid" ? "flex-1" : undefined}
              {...cardActions}
            />
          )}
        />
      )}
    </Section>
  );
}

function Arranged<T>({
  arrangement,
  items,
  render,
}: {
  arrangement: RecommendedDoctorSectionProps["arrangement"];
  items: T[];
  render: (item: T) => React.ReactNode;
}) {
  if (arrangement === "carousel") {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="-mx-5"
        contentContainerClassName="gap-3 px-5"
      >
        {items.map(render)}
      </ScrollView>
    );
  }
  if (arrangement === "grid") {
    const rows: T[][] = [];
    for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
    return (
      <View className="gap-3">
        {rows.map((row, r) => (
          <View key={r} className="flex-row gap-3">
            {row.map(render)}
            {row.length === 1 ? <View className="flex-1" /> : null}
          </View>
        ))}
      </View>
    );
  }
  return <View className="gap-3">{items.map(render)}</View>;
}

