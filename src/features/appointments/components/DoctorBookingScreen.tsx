import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";

import { Avatar, Text, useToast } from "@/shared/components/ui";
import { BookingHeroSkeleton } from "@/features/patients/components/skeletons/PatientSkeletons";

import type { DoctorView } from "@/features/patients/api/types";
import { SectionError } from "@/features/patients/components/dashboard/SectionError";
import { DemoClinicBanner } from "@/features/patients/components/SampleDataBanner";
import { demoText } from "@/features/patients/fixtures";
import { formatFee } from "@/features/patients/lib/layout";

import { bookAppointment } from "../api/appointments";
import { useDoctor } from "../hooks/useAppointments";
import { useFavouriteDoctors, type FavouriteDoctors } from "../hooks/useFavourites";
import { experienceLabel } from "../lib/directory";
import { FavouriteButton } from "./FavouriteButton";
import { SlotBooking } from "./SlotBooking";

/** A doctor's details and live free times; booking goes straight to the appointments API.
 * Plan 54: a profile header on the accent colour, the heart, and a month calendar. With
 * intent "book" (the Book action), the screen scrolls to the calendar once the doctor loads. */
export function DoctorBookingScreen({ doctorId, intent }: { doctorId: string; intent?: string }) {
  const doctor = useDoctor(doctorId);
  const toast = useToast();
  const favourites = useFavouriteDoctors(() => toast({ message: "Couldn't update favourites. Try again.", tone: "danger" }));
  const scroll = useRef<ScrollViewInstance>(null);
  const [bookingY, setBookingY] = useState<number | null>(null);
  const scrolled = useRef(false);

  useEffect(() => {
    if (intent === "book" && bookingY !== null && !scrolled.current) {
      scrolled.current = true;
      scroll.current?.scrollTo({ y: Math.max(0, bookingY - 16), animated: true });
    }
  }, [intent, bookingY]);

  return (
    <ScrollView ref={scroll} className="flex-1" contentContainerClassName="mx-auto w-full max-w-[760px] gap-8 px-5 py-8">
      <DemoClinicBanner />
      {doctor.status === "loading" ? (
        <BookingHeroSkeleton />
      ) : doctor.status === "error" ? (
        <SectionError error={doctor.error} onRetry={doctor.reload} />
      ) : (
        <>
          <ProfileHero doctor={doctor.data} favourites={favourites} />
          {doctor.data.isActive ? (
            <View onLayout={(e) => setBookingY(e.nativeEvent.layout.y)}>
              <SlotBooking
                mode="book"
                datePicker="calendar"
                doctor={doctor.data}
                submit={(input) => bookAppointment({ doctorId: doctor.data.id, ...input })}
                onDone={(saved) => {
                  toast({ message: demoText("Visit booked", "booked"), tone: "success" });
                  router.replace({ pathname: "/patient/appointments/[id]", params: { id: saved.id } });
                }}
              />
            </View>
          ) : (
            <Text variant="body" tone="secondary">
              This doctor isn&apos;t taking bookings right now.
            </Text>
          )}
        </>
      )}
    </ScrollView>
  );
}

/** Name, specialty and fee pills, experience, photo or initials, and the heart. Only API facts. */
function ProfileHero({ doctor, favourites }: { doctor: DoctorView; favourites: FavouriteDoctors }) {
  const details = [doctor.qualification, `${experienceLabel(doctor.experienceYears)} experience`].filter(Boolean).join(" · ");
  return (
    <View className="gap-5 overflow-hidden rounded-2xl bg-accent p-5 native:corner-squircle">
      <View className="flex-row items-start gap-3">
        <View className="min-w-0 flex-1 flex-row flex-wrap gap-2">
          <Pill label={doctor.specialization} />
          <Pill label={`${formatFee(doctor.consultationFee)} / visit`} />
        </View>
        {favourites.status === "ready" ? (
          <FavouriteButton
            tone="onAccent"
            active={favourites.ids.has(doctor.id)}
            disabled={favourites.pending.has(doctor.id)}
            onToggle={() => favourites.toggle(doctor.id)}
          />
        ) : null}
      </View>
      <View className="flex-row items-end gap-4">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="h2" tone="onAccent" accessibilityRole="header">
            {doctor.fullName}
          </Text>
          <Text variant="body-sm" tone="onAccent" className="opacity-90">
            {details}
          </Text>
        </View>
        <Avatar name={doctor.fullName} src={doctor.avatarUrl ?? undefined} size="lg" className="border-2 border-on-accent/40" />
      </View>
    </View>
  );
}

function Pill({ label }: { label: string }) {
  return (
    <View className="h-8 justify-center rounded-full border border-on-accent/40 px-3">
      <Text variant="body-sm" tone="onAccent" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
