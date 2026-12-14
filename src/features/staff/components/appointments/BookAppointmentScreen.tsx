import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Button, Card, Icon, keyboardScroll, Text, useToast } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { SlotBooking } from "../../../appointments/components/SlotBooking";
import { formatFee, layoutFor } from "../../../patients/lib/layout";
import { bookForPatient, getPatientName, getStaffAvailability } from "../../api/appointments";
import type { DoctorView } from "../../api/types";
import { useStaffDoctors } from "../../hooks/useStaffAppointments";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { SectionBody } from "../SectionCard";
import { PersonRowsSkeleton } from "../skeletons/ListRowsSkeleton";
import { PatientPicker, type PickedPatient } from "./PatientPicker";

/**
 * Front-desk booking (plan 35b): patient → doctor → day and free time → confirm. Free times come
 * from the server; it re-checks the slot when saving and offers alternatives if it was just taken.
 * Nothing is said to be booked until the server confirms.
 */
export function BookAppointmentScreen({
  role,
  patientId,
  doctorId,
  date,
}: {
  role: FrontDeskRole;
  patientId?: string;
  /** Opened from a doctor's page: that doctor (if active) and day are chosen once the list loads. */
  doctorId?: string;
  date?: string;
}) {
  const toast = useToast();
  const doctors = useStaffDoctors();
  const [patient, setPatient] = useState<PickedPatient | null>(null);
  const [doctor, setDoctor] = useState<DoctorView | null>(null);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";

  // Opened from a doctor's page (?doctor=ID&date=…): choose that doctor once, if it is active.
  const doctorList = doctors.status === "ready" ? doctors.data.doctors : null;
  // Plan 77: checked while rendering whenever the list or the ID changes (not in an effect). Starts from
  // "no list seen", so a list that is already there on the first render is checked too.
  const [seen, setSeen] = useState<{ doctorId: typeof doctorId; list: typeof doctorList } | null>(null);
  if (!seen || seen.doctorId !== doctorId || seen.list !== doctorList) {
    setSeen({ doctorId, list: doctorList });
    const match = doctorId && doctorList ? doctorList.find((x) => x.id === doctorId && x.isActive) : undefined;
    if (match) setDoctor((prev) => prev ?? match);
  }

  // Opened from a patient record (?patient=ID): look the patient up by ID for the name only.
  useEffect(() => {
    if (!patientId) return;
    let current = true;
    getPatientName(patientId)
      .then((p) => current && setPatient((prev) => prev ?? p))
      .catch(() => undefined); // Unknown ID: staff simply search for the patient instead.
    return () => {
      current = false;
    };
  }, [patientId]);

  return (
    <ScrollView className="flex-1" {...keyboardScroll} contentContainerClassName={cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="Book appointment"
        description="Times are India time and come straight from the doctor's schedule."
        actions={<Button title="Cancel" variant="text" size="md" onPress={() => router.replace(staffPaths.appointments(role))} />}
      />

      <Step n={1} title="Patient" done={patient !== null}>
        <PatientPicker value={patient} onChange={setPatient} label="Find the patient" />
        {!patient ? (
          <Button
            title="Register a new patient"
            variant="text"
            size="sm"
            className="self-start"
            onPress={() => router.push(staffPaths.registerPatient(role))}
          />
        ) : null}
      </Step>

      <Step n={2} title="Doctor" done={doctor !== null} disabled={!patient}>
        {doctor ? (
          <View className="flex-row items-center gap-3 rounded-lg border border-border bg-surface p-3 native:corner-squircle">
            <Avatar name={doctor.fullName} seed={doctor.id} size="sm" />
            <View className="min-w-0 flex-1">
              <Text variant="body" numberOfLines={1} className="font-inter-medium">
                {doctor.fullName}
              </Text>
              <Text variant="caption" numberOfLines={1}>
                {doctor.specialization} · {formatFee(doctor.consultationFee)}
              </Text>
            </View>
            <Button title="Change" variant="text" size="sm" onPress={() => setDoctor(null)} />
          </View>
        ) : (
          <Card tone="outline" padding="none">
            <SectionBody
              section={doctors}
              isEmpty={(d) => d.doctors.every((x) => !x.isActive)}
              empty={{ icon: "doctor", title: "No active doctors", description: "An admin can reactivate a doctor." }}
              skeleton={<PersonRowsSkeleton rows={4} gap={3} inset={4} chevron={false} label="Loading doctors" />}
            >
              {(d) => (
                <View accessibilityRole="list">
                  {d.doctors
                    .filter((x) => x.isActive)
                    .map((x, i) => (
                      <Pressable
                        key={x.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Choose ${x.fullName}, ${x.specialization}`}
                        onPress={() => setDoctor(x)}
                        className={cn(
                          "flex-row items-center gap-3 px-4 py-3 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary",
                          i > 0 && "border-t border-border",
                        )}
                      >
                        <Avatar name={x.fullName} seed={x.id} size="sm" />
                        <View className="min-w-0 flex-1">
                          <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                            {x.fullName}
                          </Text>
                          <Text variant="caption" numberOfLines={1}>
                            {x.specialization} · {x.experienceYears} yrs · {formatFee(x.consultationFee)}
                          </Text>
                        </View>
                        <Icon name="chevron-right" size="sm" tone="tertiary" />
                      </Pressable>
                    ))}
                </View>
              )}
            </SectionBody>
          </Card>
        )}
      </Step>

      <Step n={3} title="Day and time" disabled={!patient || !doctor}>
        {patient && doctor ? (
          <SlotBooking
            key={`${patient.id}:${doctor.id}`}
            mode="book"
            audience="staff"
            patientName={patient.fullName}
            doctor={doctor}
            initialDate={doctor.id === doctorId ? date : undefined}
            loadAvailability={getStaffAvailability}
            submit={(input) =>
              bookForPatient({
                patientId: patient.id,
                doctorId: doctor.id,
                date: input.date,
                startTime: input.startTime,
                reason: input.reason,
              })
            }
            onDone={(saved) => {
              toast({ message: "Appointment booked", tone: "success" });
              router.replace(staffPaths.appointment(role, saved.id));
            }}
          />
        ) : null}
      </Step>
    </ScrollView>
  );
}

function Step({
  n,
  title,
  done,
  disabled,
  children,
}: {
  n: number;
  title: string;
  done?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <View className={cn("gap-3", disabled && "opacity-50")} aria-disabled={disabled}>
      <View className="flex-row items-center gap-3">
        <View className={cn("size-7 items-center justify-center rounded-full", done ? "bg-accent" : "bg-surface-secondary")}>
          {done ? (
            <Icon name="check" size="sm" tone="onAccent" />
          ) : (
            <Text variant="caption" tone="secondary" className="font-inter-semibold">
              {String(n)}
            </Text>
          )}
        </View>
        <Text variant="h4" accessibilityRole="header">
          {title}
        </Text>
      </View>
      {disabled ? null : children}
    </View>
  );
}
