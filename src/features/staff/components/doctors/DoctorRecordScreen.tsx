import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Avatar, Badge, Button, Card, Checkbox, EmptyState, Input, keyboardScroll, Modal, Text, useToast } from "@/shared/components/ui";
import { toRemoteError } from "@/shared/hooks/useRemoteData";
import { cn } from "@/shared/lib/cn";

import { DateStrip } from "../../../appointments/components/DateStrip";
import { SlotPicker } from "../../../appointments/components/SlotPicker";
import { useAvailability } from "../../../appointments/hooks/useAppointments";
import { bookingDates, MAX_DAYS_AHEAD } from "../../../appointments/lib/booking";
import { formatTime } from "../../../patients/lib/clinic-time";
import { BREAKPOINTS, formatFee, layoutFor } from "../../../patients/lib/layout";
import { getStaffAvailability } from "../../api/appointments";
import { updateDoctor } from "../../api/doctors";
import type { DoctorView } from "../../api/types";
import { useDoctorRecord } from "../../hooks/useStaffDoctorScreens";
import { clinicDay } from "../../lib/dashboard";
import {
  doctorChanges,
  formFromDoctor,
  mapDoctorServerErrors,
  validateDoctorForm,
  weekRows,
  type DoctorForm,
  type DoctorFormErrors,
} from "../../lib/doctors";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { AppointmentList } from "../AppointmentList";
import { PageHeader } from "../PageHeader";
import { SectionBody, SectionCard, SectionError } from "../SectionCard";
import { DetailScreenSkeleton } from "../skeletons/DetailScreenSkeleton";
import { AppointmentRowsSkeleton } from "../skeletons/ListRowsSkeleton";

/**
 * One doctor (plan 35d): profile, recurring weekly hours, free times for a chosen day, and the
 * next scheduled visits. Admins can edit the profile and active status (PATCH, admin-only on the
 * server). Days off have no API of their own: they show up as a day with no free times.
 */
export function DoctorRecordScreen({ role, id, edit }: { role: FrontDeskRole; id: string; edit: boolean }) {
  const { sections, reload } = useDoctorRecord(id);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[1040px] gap-6 pb-safe", phone ? "p-4" : "p-8");
  const doctor = sections.doctor;

  if (doctor.status === "loading") {
    return (
      <DetailScreenSkeleton pad={pad} variant="record" label="Loading doctor" />
    );
  }
  if (doctor.status === "error") {
    return (
      <ScrollView contentContainerClassName={pad}>
        {doctor.error.code === "DOCTOR_NOT_FOUND" ? (
          <EmptyState
            icon="doctor"
            title="Doctor not available"
            description="This doctor doesn't exist or is inactive."
            action={<Button title="All doctors" size="md" onPress={() => router.replace(staffPaths.doctors(role))} />}
          />
        ) : (
          <Card tone="outline" padding="none">
            <SectionError error={doctor.error} onRetry={doctor.reload} />
          </Card>
        )}
      </ScrollView>
    );
  }

  const d = doctor.data;
  // Only admins edit; a receptionist who opens ?action=edit just sees the profile. The server rejects their PATCH anyway.
  if (edit && role === "admin") {
    return <EditDoctor role={role} doctor={d} pad={pad} onSaved={() => reload(["doctor"])} />;
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName={pad}>
      <PageHeader
        title="Doctor"
        actions={
          <View className="flex-row flex-wrap gap-2">
            {d.isActive ? (
              <Button title="Book with this doctor" size="md" onPress={() => router.push(staffPaths.bookWithDoctor(role, d.id))} />
            ) : null}
            {role === "admin" ? (
              <Button title="Edit" variant="outline" size="md" onPress={() => router.push(staffPaths.editDoctor(role, d.id))} />
            ) : null}
          </View>
        }
      />

      <Card tone="outline" padding="lg" className="gap-4">
        <View className="flex-row items-center gap-4">
          <Avatar name={d.fullName} seed={d.id} size="lg" />
          <View className="min-w-0 flex-1 gap-1">
            <Text variant="h4" numberOfLines={2}>
              {d.fullName}
            </Text>
            <Text variant="body-sm" tone="secondary">
              {d.specialization}
            </Text>
          </View>
          <Badge label={d.isActive ? "Active" : "Inactive"} tone={d.isActive ? "success" : "neutral"} />
        </View>
        <View className="flex-row flex-wrap gap-x-8 gap-y-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <Fact label="Qualification" value={d.qualification} />
          <Fact label="Experience" value={`${d.experienceYears} yrs`} />
          <Fact label="Consultation fee" value={formatFee(d.consultationFee)} />
        </View>
      </Card>

      <View className={cn("gap-6", !phone && "flex-row items-start")}>
        <View className="min-w-0 flex-1 gap-6">
          <SectionCard title="Weekly hours" subtitle="Repeats every week · India time" refreshing={sections.schedule.refreshing}>
            <SectionBody section={sections.schedule}>
              {(s) => (
                <View>
                  {weekRows(s.days).map((row, i) => (
                    <View key={row.dayOfWeek} className={cn("flex-row items-start gap-4 px-5 py-3", i > 0 && "border-t border-border")}>
                      <Text variant="body-sm" className="w-24 font-inter-medium">
                        {row.name}
                      </Text>
                      <View className="min-w-0 flex-1 gap-0.5">
                        {row.blocks.length === 0 ? (
                          <Text variant="body-sm" tone="tertiary">
                            Not working
                          </Text>
                        ) : (
                          row.blocks.map((b) => (
                            <Text key={b.startTime} variant="body-sm">
                              {formatTime(b.startTime)} – {formatTime(b.endTime)}
                              <Text variant="caption"> · {b.slotDurationMinutes}-min slots</Text>
                            </Text>
                          ))
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </SectionBody>
          </SectionCard>
        </View>
        <View className="min-w-0 flex-1 gap-6">
          <FreeTimes role={role} doctor={d} />
        </View>
      </View>

      <SectionCard title="Next scheduled visits" refreshing={sections.upcoming.refreshing}>
        <SectionBody
          section={sections.upcoming}
          isEmpty={(u) => u.appointments.length === 0}
          empty={{ icon: "appointment", title: "Nothing scheduled", description: "Upcoming visits with this doctor will appear here." }}
          skeleton={<AppointmentRowsSkeleton label="Loading scheduled visits" />}
        >
          {(u) => (
            <>
              <UpcomingRows rows={u.appointments} role={role} />
              <View className="border-t border-border px-5 py-3">
                <Button
                  title="All appointments with this doctor"
                  variant="text"
                  size="sm"
                  className="self-start"
                  onPress={() => router.push(staffPaths.doctorAppointments(role, d.id))}
                />
              </View>
            </>
          )}
        </SectionBody>
      </SectionCard>
    </ScrollView>
  );
}

function UpcomingRows({ rows, role }: { rows: Parameters<typeof AppointmentList>[0]["rows"]; role: FrontDeskRole }) {
  const wide = useWindowDimensions().width >= BREAKPOINTS.desktop;
  return (
    <AppointmentList
      rows={rows}
      wide={wide}
      today={clinicDay(new Date()).today}
      onPress={(a) => router.push(staffPaths.appointment(role, a.id))}
    />
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[140px] gap-0.5">
      <Text variant="caption">{label}</Text>
      <Text variant="body-sm" className="font-inter-medium">
        {value}
      </Text>
    </View>
  );
}

const DAYS_SHOWN = 14;

/** Free times for one day, straight from the server; picking one opens booking with this doctor and day. */
function FreeTimes({ role, doctor }: { role: FrontDeskRole; doctor: DoctorView }) {
  const today = clinicDay(new Date()).today;
  const [count, setCount] = useState(DAYS_SHOWN);
  const [date, setDate] = useState(today);
  const availability = useAvailability(doctor.id, date, getStaffAvailability);

  return (
    <SectionCard title="Free times" subtitle="India time · updates live">
      <View className="gap-4 p-5">
        <DateStrip
          dates={bookingDates(today, count)}
          selected={date}
          today={today}
          onSelect={setDate}
          onMore={count <= MAX_DAYS_AHEAD ? () => setCount((c) => c + DAYS_SHOWN) : undefined}
        />
        {doctor.isActive ? (
          <>
            <SlotPicker
              availability={availability}
              selected={null}
              onPick={() => router.push(staffPaths.bookWithDoctor(role, doctor.id, date))}
            />
            <Text variant="caption">
              No free times can mean a day off, no hours that weekday, or a full day. Tap a time to book it.
            </Text>
          </>
        ) : (
          <Text variant="body-sm" tone="secondary">
            Inactive doctors have no free times. Reactivate the doctor to allow bookings.
          </Text>
        )}
      </View>
    </SectionCard>
  );
}

function EditDoctor({ role, doctor, pad, onSaved }: { role: FrontDeskRole; doctor: DoctorView; pad: string; onSaved: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<DoctorForm>(formFromDoctor(doctor));
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<DoctorFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const errors = validateDoctorForm(form);
  const show = (k: keyof DoctorForm) => serverErrors[k] ?? (submitted ? errors[k] : undefined);
  const set = <K extends keyof DoctorForm>(k: K, v: DoctorForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setServerErrors((e) => ({ ...e, [k]: undefined }));
    setFormError(null);
  };
  const back = () => router.replace(staffPaths.doctor(role, doctor.id));

  const save = async () => {
    const changes = doctorChanges(doctor, form);
    if (Object.keys(changes).length === 0) return back();
    setSaving(true);
    setFormError(null);
    try {
      await updateDoctor(doctor.id, changes);
      toast({ message: "Doctor updated", tone: "success" });
      onSaved();
      back();
    } catch (e) {
      if (e instanceof ApiError && e.code === "VALIDATION_ERROR" && e.details.length > 0) {
        setServerErrors(mapDoctorServerErrors(e.details));
        setFormError("The server couldn't accept some values. Check the highlighted fields.");
      } else {
        setFormError(toRemoteError(e).message);
      }
    } finally {
      setSaving(false);
    }
  };

  const submit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) {
      setFormError("Check the highlighted fields.");
      return;
    }
    // Turning a doctor off stops new bookings: ask first.
    if (doctor.isActive && !form.isActive) setConfirmDeactivate(true);
    else void save();
  };

  return (
    <ScrollView className="flex-1" {...keyboardScroll} contentContainerClassName={pad} keyboardShouldPersistTaps="handled">
      <PageHeader title="Edit doctor" description={`${doctor.fullName}. Name, weekly hours and days off can't be changed here yet.`} />
      <Card tone="outline" padding="lg" className="gap-5">
        <Input
          label="Specialization"
          value={form.specialization}
          onChangeText={(v) => set("specialization", v)}
          error={show("specialization")}
          maxLength={100}
          disabled={saving}
        />
        <Input
          label="Qualification"
          value={form.qualification}
          onChangeText={(v) => set("qualification", v)}
          error={show("qualification")}
          maxLength={200}
          disabled={saving}
        />
        <View className="flex-row gap-4">
          <View className="min-w-0 flex-1">
            <Input
              label="Experience (years)"
              value={form.experienceYears}
              onChangeText={(v) => set("experienceYears", v)}
              error={show("experienceYears")}
              keyboardType="number-pad"
              maxLength={2}
              disabled={saving}
            />
          </View>
          <View className="min-w-0 flex-1">
            <Input
              label="Consultation fee (₹)"
              value={form.consultationFee}
              onChangeText={(v) => set("consultationFee", v)}
              error={show("consultationFee")}
              keyboardType="decimal-pad"
              maxLength={11}
              disabled={saving}
            />
          </View>
        </View>
        <Checkbox
          checked={form.isActive}
          onChange={(v) => set("isActive", v)}
          label="Active — open for new bookings"
          disabled={saving}
        />
        {formError ? (
          <Text variant="body-sm" tone="danger" accessibilityLiveRegion="polite">
            {formError}
          </Text>
        ) : null}
        <View className="flex-row flex-wrap gap-3">
          <Button title="Save changes" size="md" loading={saving} onPress={submit} />
          <Button title="Cancel" variant="text" size="md" disabled={saving} onPress={back} />
        </View>
      </Card>

      <Modal
        visible={confirmDeactivate}
        onClose={() => setConfirmDeactivate(false)}
        dismissible={false}
        title="Make this doctor inactive?"
        description={`${doctor.fullName} will have no free times, so no new visits can be booked. Existing appointments stay as they are.`}
        actions={
          <>
            <Button title="Keep active" variant="text" size="md" onPress={() => setConfirmDeactivate(false)} />
            <Button
              title="Make inactive"
              variant="destructive"
              size="md"
              onPress={() => {
                setConfirmDeactivate(false);
                void save();
              }}
            />
          </>
        }
      />
    </ScrollView>
  );
}
