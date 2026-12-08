/* Development demo mode only (plan 33): an in-memory clinic that answers the same 11 calls as the
real appointments and dashboard API, with the same shapes, statuses, error codes and reschedule
semantics as the server. Nothing is stored on the device or sent to the server: state lives in
this module's memory and resets on reload.

Authentication stays real. Every public method first calls `verifyPatient` (the app's existing
getOwnPatient → authedRequest → GET /api/v1/patients/me, with the existing token refresh) exactly
once, and touches sample data only after the server answers. The server-returned patient id is
used as an in-memory namespace only; it is never treated as proof of identity. This file never
reads the session or decodes a token.

Relative ".ts" imports (not "@/") so Node's test runner can load it, as in features/appointments/lib/booking.ts.
Errors are built by the injected `makeError` (the app passes the real ApiError), because Node's
type-stripping test runner cannot load shared/api/client.ts. */
import { isChangeable } from "../../appointments/lib/booking.ts";
import { addDays, clinicNow } from "../lib/clinic-time.ts";
import type { getAppointment, getAvailability, getDoctor, getMonthAvailability, bookAppointment, listDoctors, listMyAppointments, rescheduleAppointment } from "../../appointments/api/appointments";
import type { addFavouriteDoctor, listFavouriteDoctors, removeFavouriteDoctor } from "../api/favourites";
import type { cancelAppointment, getClinicDoctors, getRecentAppointments, getScheduledFrom } from "../api/dashboard";
import type { AppointmentView, AppointmentsPage, DoctorView, DoctorsPage } from "../api/types";

import { DEMO_CLINIC_TIME_ZONE, DEMO_DOCTORS, DEMO_LEAVE_DOCTOR_ID, DEMO_SCHEDULES, DEMO_SEED_VISITS } from "./clinic.ts";
import { alternativesFor, computeDemoFreeSlots, timeToMinutes, toDbTime, weekdayOf, type DemoSlot } from "./demo-slots.ts";

/** The same signatures as the real functions, so screens and hooks cannot tell the difference.
 * Plan 54 added the month view and favourites (sample favourites stay in this module's memory). */
export type DemoClinic = {
  getMonthAvailability: typeof getMonthAvailability;
  listFavouriteDoctors: typeof listFavouriteDoctors;
  addFavouriteDoctor: typeof addFavouriteDoctor;
  removeFavouriteDoctor: typeof removeFavouriteDoctor;
  listDoctors: typeof listDoctors;
  getDoctor: typeof getDoctor;
  getAvailability: typeof getAvailability;
  bookAppointment: typeof bookAppointment;
  listMyAppointments: typeof listMyAppointments;
  getAppointment: typeof getAppointment;
  rescheduleAppointment: typeof rescheduleAppointment;
  getScheduledFrom: typeof getScheduledFrom;
  getRecentAppointments: typeof getRecentAppointments;
  getClinicDoctors: typeof getClinicDoctors;
  cancelAppointment: typeof cancelAppointment;
};

export type DemoLiveEvent =
  | { type: "appointment.changed"; appointmentId: string }
  | { type: "slots.changed"; doctorId: string; date: string };

export type DemoClinicDeps = {
  /** The clock. */
  now: () => Date;
  /** The real getOwnPatient(): the server's own patient record, null without one; throws ApiError (401, network…) otherwise. */
  verifyPatient: () => Promise<{ id: string } | null>;
  /** Raises the same live events the server sends, so the existing hooks refetch. */
  emit: (event: DemoLiveEvent) => void;
  /** Builds the same error the real API throws: the app passes `new ApiError(...)`. */
  makeError: (status: number, code: string, message: string, details?: { path: string; message?: string }[], alternatives?: DemoSlot[]) => Error;
  /** Response delay in ms (200–400 by default, so loading states still show). */
  delayMs?: () => number;
};

type Leave = { startDate: string; endDate: string };
type DemoState = { visits: AppointmentView[]; leave: Leave; nextId: number; favourites: string[] };

const MAX_DAYS_AHEAD = 90;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

const copy = (v: AppointmentView): AppointmentView => ({ ...v, doctor: { ...v.doctor } });
const released = (status: AppointmentView["status"]) => status === "cancelled" || status === "rescheduled";

export function realDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  // Month 13 etc. gives an Invalid Date, whose toISOString() would throw.
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** First Monday on or after (today + 7), then two more days: three consecutive calendar days. */
export function demoLeaveFor(today: string): Leave {
  const base = addDays(today, 7);
  const isoDow = ((weekdayOf(base) + 6) % 7) + 1;
  const startDate = addDays(base, (8 - isoDow) % 7);
  return { startDate, endDate: addDays(startDate, 2) };
}

function scheduleOf(doctorId: string) {
  return DEMO_SCHEDULES.find((s) => s.doctorId === doctorId);
}

function doctorRef(doctor: DoctorView) {
  return { id: doctor.id, fullName: doctor.fullName, specialization: doctor.specialization };
}

/** The starting visits for one patient, dated from the clinic's today (Asia/Kolkata). */
export function seedVisits(today: string): AppointmentView[] {
  return DEMO_SEED_VISITS.map((seed) => {
    const doctor = DEMO_DOCTORS.find((d) => d.id === seed.doctorId)!;
    const schedule = scheduleOf(seed.doctorId)!;
    const step = seed.when.direction === "forward" ? 1 : -1;
    let date = addDays(today, seed.when.fromOffset);
    while (!schedule.days.includes(weekdayOf(date))) date = addDays(date, step);
    const block = schedule.blocks.find((b) => timeToMinutes(seed.startTime) >= timeToMinutes(b.startTime) && timeToMinutes(seed.startTime) < timeToMinutes(b.endTime))!;
    const end = timeToMinutes(seed.startTime) + block.slotDurationMinutes;
    const endTime = `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
    return {
      id: seed.id,
      date,
      startTime: toDbTime(seed.startTime),
      endTime: toDbTime(endTime),
      status: seed.status,
      reason: seed.reason,
      rescheduledFrom: seed.rescheduledFrom ?? null,
      doctor: doctorRef(doctor),
    };
  });
}

export function createDemoClinic(deps: DemoClinicDeps): DemoClinic {
  const notFound = () => deps.makeError(404, "APPOINTMENT_NOT_FOUND", "Appointment not found");
  const doctorNotFound = () => deps.makeError(404, "DOCTOR_NOT_FOUND", "Doctor not found");
  const notChangeable = (message = "Only an upcoming scheduled appointment can be changed") =>
    deps.makeError(409, "APPOINTMENT_NOT_CHANGEABLE", message);
  const slotNotAvailable = (alternatives: DemoSlot[]) =>
    deps.makeError(409, "SLOT_NOT_AVAILABLE", "That time is not available", [], alternatives);
  const invalid = (path: string, message: string) =>
    deps.makeError(400, "VALIDATION_ERROR", "Request validation failed", [{ path, message }]);

  /* One active store at a time, for the patient the server last confirmed. */
  let active: { patientId: string; state: DemoState } | null = null;

  const delay = () => new Promise<void>((resolve) => setTimeout(resolve, deps.delayMs ? deps.delayMs() : 200 + Math.floor(Math.random() * 201)));

  /* Exactly one server check per public call; sample data is read or changed only after it succeeds. */
  async function withPatient<T>(fn: (state: DemoState) => T): Promise<T> {
    await delay();
    let patient: { id: string } | null;
    try {
      patient = await deps.verifyPatient();
    } catch (error) {
      // Signed out, or the session could not be refreshed: drop the sample data with it.
      if ((error as { status?: unknown } | null)?.status === 401) active = null;
      throw error;
    }
    if (!patient) throw deps.makeError(404, "PATIENT_NOT_FOUND", "Create your patient profile first");
    if (!active || active.patientId !== patient.id) {
      const today = clinicNow(deps.now()).date;
      active = { patientId: patient.id, state: { visits: seedVisits(today), leave: demoLeaveFor(today), nextId: DEMO_SEED_VISITS.length + 1, favourites: [] } };
    }
    return fn(active.state);
  }

  /* ---- Internal helpers: no verification here (callers already verified once). ---- */

  function findDoctor(id: string): DoctorView {
    const doctor = DEMO_DOCTORS.find((d) => d.id === id && d.isActive);
    if (!doctor) throw doctorNotFound();
    return doctor;
  }

  function checkDateWindow(date: string, path = "date") {
    if (!realDate(date)) throw invalid(path, "Use a real date in YYYY-MM-DD format");
    const today = clinicNow(deps.now()).date;
    if (date < today) throw invalid(path, "Date is in the past");
    if (date > addDays(today, MAX_DAYS_AHEAD)) throw invalid(path, `Date is more than ${MAX_DAYS_AHEAD} days ahead`);
  }

  function freeSlots(state: DemoState, doctor: DoctorView, date: string): DemoSlot[] {
    const now = clinicNow(deps.now());
    const schedule = scheduleOf(doctor.id);
    const weekday = weekdayOf(date);
    const blocks = schedule && schedule.days.includes(weekday) ? schedule.blocks : [];
    const onDayOff = doctor.id === DEMO_LEAVE_DOCTOR_ID && date >= state.leave.startDate && date <= state.leave.endDate;
    const booked = state.visits.filter((v) => v.doctor.id === doctor.id && v.date === date && !released(v.status));
    return computeDemoFreeSlots({
      isActive: doctor.isActive,
      blocks,
      onDayOff,
      booked,
      date,
      today: now.date,
      nowMinutes: now.hour * 60 + now.minute,
    });
  }

  function findVisit(state: DemoState, id: string): AppointmentView {
    const visit = state.visits.find((v) => v.id === id);
    if (!visit) throw notFound();
    return visit;
  }

  function newId(state: DemoState) {
    return `demo-apt-${String(state.nextId++).padStart(3, "0")}`;
  }

  function doctorsPage(params: { page?: number; pageSize?: number; specialization?: string }): DoctorsPage {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 50;
    const all = DEMO_DOCTORS.filter((d) => d.isActive && (!params.specialization || d.specialization === params.specialization));
    return {
      doctors: all.slice((page - 1) * pageSize, page * pageSize).map((d) => ({ ...d })),
      pagination: { page, pageSize, total: all.length, totalPages: Math.ceil(all.length / pageSize) },
    };
  }

  function visitsPage(state: DemoState, params: Parameters<typeof listMyAppointments>[0]): AppointmentsPage {
    const dir = params.order === "asc" ? 1 : -1;
    const all = state.visits
      .filter((v) => (!params.status || v.status === params.status) && (!params.from || v.date >= params.from) && (!params.to || v.date <= params.to))
      .sort((a, b) => dir * (a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)) || a.id.localeCompare(b.id));
    const { page, pageSize } = params;
    return {
      appointments: all.slice((page - 1) * pageSize, page * pageSize).map(copy),
      pagination: { page, pageSize, total: all.length, totalPages: Math.ceil(all.length / pageSize) },
    };
  }

  /* ---- The public methods ---- */

  return {
    listDoctors: (params = {}) => withPatient(() => doctorsPage(params)),

    getDoctor: (id) => withPatient(() => ({ ...findDoctor(id) })),

    getAvailability: (doctorId, date) =>
      withPatient((state) => {
        const doctor = findDoctor(doctorId);
        checkDateWindow(date);
        return { doctorId, date, timezone: DEMO_CLINIC_TIME_ZONE, slots: freeSlots(state, doctor, date) };
      }),

    getMonthAvailability: (doctorId, month) =>
      withPatient((state) => {
        const doctor = findDoctor(doctorId);
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw invalid("month", "Use a month in YYYY-MM format");
        const today = clinicNow(deps.now()).date;
        const last = addDays(today, MAX_DAYS_AHEAD);
        if (month < today.slice(0, 7) || month > last.slice(0, 7)) throw invalid("month", `Month must fall within the next ${MAX_DAYS_AHEAD} days`);
        const days: { date: string; freeSlots: number }[] = [];
        for (let date = `${month}-01`; date.startsWith(month); date = addDays(date, 1)) {
          if (date < today || date > last) continue;
          days.push({ date, freeSlots: freeSlots(state, doctor, date).length });
        }
        return { doctorId, month, timezone: DEMO_CLINIC_TIME_ZONE, days };
      }),

    listFavouriteDoctors: () => withPatient((state) => state.favourites.filter((id) => DEMO_DOCTORS.some((d) => d.id === id && d.isActive))),

    addFavouriteDoctor: (doctorId) =>
      withPatient((state) => {
        findDoctor(doctorId);
        if (!state.favourites.includes(doctorId)) state.favourites.push(doctorId);
      }),

    removeFavouriteDoctor: (doctorId) =>
      withPatient((state) => {
        state.favourites = state.favourites.filter((id) => id !== doctorId);
      }),

    bookAppointment: (body) =>
      withPatient((state) => {
        if (!HH_MM.test(body.startTime)) throw invalid("startTime", "Use HH:MM, 24-hour");
        checkDateWindow(body.date);
        const doctor = findDoctor(body.doctorId);
        const slots = freeSlots(state, doctor, body.date);
        const slot = slots.find((s) => s.startTime === body.startTime);
        if (!slot) throw slotNotAvailable(alternativesFor(slots, body.startTime));
        const visit: AppointmentView = {
          id: newId(state),
          date: body.date,
          startTime: toDbTime(slot.startTime),
          endTime: toDbTime(slot.endTime),
          status: "scheduled",
          reason: body.reason?.trim() ? body.reason.trim() : null,
          rescheduledFrom: null,
          doctor: doctorRef(doctor),
        };
        state.visits.push(visit);
        deps.emit({ type: "appointment.changed", appointmentId: visit.id });
        deps.emit({ type: "slots.changed", doctorId: doctor.id, date: visit.date });
        return copy(visit);
      }),

    listMyAppointments: (params) => withPatient((state) => visitsPage(state, params)),

    getAppointment: (id) => withPatient((state) => copy(findVisit(state, id))),

    rescheduleAppointment: (id, body) =>
      withPatient((state) => {
        const old = findVisit(state, id);
        if (!isChangeable(old, deps.now())) throw notChangeable();
        if (!HH_MM.test(body.startTime)) throw invalid("startTime", "Use HH:MM, 24-hour");
        checkDateWindow(body.date);
        if (old.date === body.date && old.startTime.slice(0, 5) === body.startTime) {
          throw notChangeable("The appointment is already at that date and time");
        }
        const doctor = findDoctor(old.doctor.id);
        // Free the old time first (as the server does), so a move within the same day can reuse it.
        // If the new slot is not free, put it back: the old visit stays scheduled.
        old.status = "rescheduled";
        const slots = freeSlots(state, doctor, body.date);
        const slot = slots.find((s) => s.startTime === body.startTime);
        if (!slot) {
          old.status = "scheduled";
          throw slotNotAvailable(alternativesFor(slots, body.startTime));
        }
        const fresh: AppointmentView = {
          id: newId(state),
          date: body.date,
          startTime: toDbTime(slot.startTime),
          endTime: toDbTime(slot.endTime),
          status: "scheduled",
          reason: old.reason,
          rescheduledFrom: old.id,
          doctor: doctorRef(doctor),
        };
        state.visits.push(fresh);
        deps.emit({ type: "appointment.changed", appointmentId: old.id });
        deps.emit({ type: "appointment.changed", appointmentId: fresh.id });
        deps.emit({ type: "slots.changed", doctorId: doctor.id, date: old.date });
        if (fresh.date !== old.date) deps.emit({ type: "slots.changed", doctorId: doctor.id, date: fresh.date });
        return copy(fresh);
      }),

    getScheduledFrom: (today, limit = 5) =>
      withPatient((state) => visitsPage(state, { status: "scheduled", from: today, order: "asc", page: 1, pageSize: limit }).appointments),

    getRecentAppointments: (limit = 5) =>
      withPatient((state) => visitsPage(state, { order: "desc", page: 1, pageSize: limit }).appointments),

    getClinicDoctors: (limit = 6) => withPatient(() => doctorsPage({ pageSize: limit }).doctors.filter((d) => d.isActive)),

    cancelAppointment: (id) =>
      withPatient((state) => {
        const visit = findVisit(state, id);
        if (!isChangeable(visit, deps.now())) throw notChangeable();
        visit.status = "cancelled";
        deps.emit({ type: "appointment.changed", appointmentId: visit.id });
        deps.emit({ type: "slots.changed", doctorId: visit.doctor.id, date: visit.date });
        return copy(visit);
      }),
  };
}
