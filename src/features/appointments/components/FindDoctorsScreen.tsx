import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, TextInput, View, useWindowDimensions } from "react-native";

import { Chip, EmptyState, Icon, keyboardScroll, Text, useToast } from "@/shared/components/ui";

import { DoctorDirectorySkeleton } from "@/features/patients/components/skeletons/PatientSkeletons";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { useThemeColor } from "@/shared/hooks/useThemeColor";

import { DemoClinicBanner } from "@/features/patients/components/SampleDataBanner";
import { SectionError } from "@/features/patients/components/dashboard/SectionError";
import { layoutFor } from "@/features/patients/lib/layout";

import { useDoctorDirectory } from "../hooks/useAppointments";
import { useFavouriteDoctors } from "../hooks/useFavourites";
import { filterDoctors, specializations } from "../lib/booking";
import { chunkRows, directoryColumns, GRID_GAP, onlyFavourites } from "../lib/directory";
import { DoctorActionBar } from "./DoctorActionBar";
import { DoctorDirectoryCard } from "./DoctorDirectoryCard";

/** The clinic's doctors from the API, searchable. Booking starts from a doctor.
 * Plan 54: a responsive card grid, a heart on each card (saved on the server), and a selected
 * card whose View Profile and Book actions appear in a bar. */
export function FindDoctorsScreen({ initialQuery = "", intent }: { initialQuery?: string; intent?: string }) {
  const pull = usePullToRefresh();
  const doctors = useDoctorDirectory();
  const toast = useToast();
  const favourites = useFavouriteDoctors(() => toast({ message: "Couldn't update favourites. Try again.", tone: "danger" }));
  const [text, setText] = useState(initialQuery);
  const [speciality, setSpeciality] = useState<string | null>(null);
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gridWidth, setGridWidth] = useState(0);
  const placeholder = useThemeColor("text-tertiary");
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";

  const open = (id: string, book: boolean) =>
    router.push({ pathname: "/patient/doctors/[id]", params: book ? { id, intent: "book" } : { id } });

  const searched = doctors.status === "ready" ? filterDoctors(doctors.data, text, speciality) : [];
  const list = onlyFavourites(searched, favourites.ids, favouritesOnly && favourites.status === "ready");
  const columns = directoryColumns(gridWidth);
  const rows = chunkRows(list, columns);
  // Hidden by a search or filter → no bar (the selection comes back if the doctor shows again).
  const selected = list.find((d) => d.id === selectedId) ?? null;
  const specialities = doctors.status === "ready" ? specializations(doctors.data) : [];
  const showChips = doctors.status === "ready" && (specialities.length > 1 || favourites.status === "ready");

  const bar = selected ? (
    <DoctorActionBar
      doctor={selected}
      placement={phone ? "docked" : "inline"}
      onViewProfile={() => open(selected.id, false)}
      onBook={() => open(selected.id, true)}
      onClear={() => setSelectedId(null)}
    />
  ) : null;

  return (
    <View className="flex-1">
      <ScrollView className="flex-1" {...keyboardScroll} refreshControl={pull} keyboardShouldPersistTaps="handled" contentContainerClassName="mx-auto w-full max-w-[960px] gap-6 px-5 py-8">
        <View className="gap-1">
          <Text variant="h3" accessibilityRole="header">
            {intent === "book" ? "Book an appointment" : "Find a doctor"}
          </Text>
          <Text variant="body" tone="secondary">
            {intent === "book" ? "Choose a doctor, then pick a free time." : "Browse the clinic's doctors and their free times."}
          </Text>
        </View>
        <DemoClinicBanner />

        <View className="h-12 flex-row items-center gap-3 rounded-full bg-surface-secondary px-4">
          <Icon name="search" tone="secondary" />
          <TextInput
            accessibilityLabel="Search by name or speciality"
            placeholder="Search by name or speciality"
            placeholderTextColor={placeholder}
            value={text}
            onChangeText={setText}
            autoCorrect={false}
            className="h-full flex-1 font-inter text-body text-text web:outline-none"
          />
        </View>

        {showChips ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {favourites.status === "ready" ? (
              <Chip
                label="Favourites"
                size="sm"
                selected={favouritesOnly}
                icon={<Icon name={favouritesOnly ? "heart" : "heart-outline"} size="sm" tone={favouritesOnly ? "onAccent" : "secondary"} />}
                onPress={() => setFavouritesOnly((v) => !v)}
              />
            ) : null}
            {specialities.length > 1 ? (
              <>
                <Chip label="All" size="sm" selected={speciality === null} onPress={() => setSpeciality(null)} />
                {specialities.map((s) => (
                  <Chip key={s} label={s} size="sm" selected={speciality === s} onPress={() => setSpeciality(s === speciality ? null : s)} />
                ))}
              </>
            ) : null}
          </ScrollView>
        ) : null}

        {!phone ? bar : null}

        {doctors.status === "loading" ? (
          <DoctorDirectorySkeleton gap={GRID_GAP} />
        ) : doctors.status === "error" ? (
          <SectionError error={doctors.error} onRetry={doctors.reload} />
        ) : doctors.data.length === 0 ? (
          <View className="rounded-xl border border-border native:corner-squircle">
            <EmptyState icon="doctor" title="No doctors listed yet" description="When the clinic adds its doctors, you can book them here." />
          </View>
        ) : list.length === 0 ? (
          <View className="rounded-xl border border-border native:corner-squircle">
            {favouritesOnly && searched.length > 0 ? (
              <EmptyState icon="heart" title="No favourite doctors here" description="Tap the heart on a doctor to save them to your favourites." />
            ) : (
              <EmptyState icon="search" title="No matching doctors" description="Try a different name or speciality." />
            )}
          </View>
        ) : (
          <View style={{ gap: GRID_GAP }} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
            {rows.map((row, r) => (
              <View key={r} className="flex-row" style={{ gap: GRID_GAP }}>
                {row.map((d) => (
                  <DoctorDirectoryCard
                    key={d.id}
                    doctor={d}
                    className="min-w-0 flex-1"
                    selected={d.id === selectedId}
                    onSelect={() => setSelectedId((id) => (id === d.id ? null : d.id))}
                    favourite={favourites.ids.has(d.id)}
                    favouritePending={favourites.pending.has(d.id)}
                    onToggleFavourite={favourites.status === "ready" ? () => favourites.toggle(d.id) : undefined}
                  />
                ))}
                {Array.from({ length: columns - row.length }, (_, i) => (
                  <View key={`spacer-${i}`} className="min-w-0 flex-1" />
                ))}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      {phone ? bar : null}
    </View>
  );
}
