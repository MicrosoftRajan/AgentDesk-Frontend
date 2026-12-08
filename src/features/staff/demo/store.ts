/* The shared in-memory staff sample store (plan 36a). Every staff screen that shows sample requests
reads from one store, so a decision appears everywhere at once. It holds no real data, writes
nothing to the device, and logs nothing. Each action first expires any overdue requests. */
import { approve, doctorCancelVisit, doctorRescheduleVisit, expireDue, reject, submitRequest, type Done, type Refusal, type VisitResult } from "./rules.ts";
import { saveSamplePrescription, setSampleVisitStatus, type SampleVisitResult } from "./consultation-rules.ts";
import { markAllRead, markRead } from "./notification-rules.ts";
import { addDayOff, addHours, removeDayOff, removeHours, updateHours } from "./schedule-rules.ts";
import type { Actor, ApprovalRequest, RequestInput, SampleDayOff, SampleMedicine, StaffDemoState, WeeklyBlock } from "./types.ts";

export type ActionResult = Done<{ request: ApprovalRequest }> | Refusal;

export type StaffDemoStore = {
  /** The current state. Frozen: change it only through the actions below. */
  getSnapshot(): StaffDemoState;
  /** Returns the unsubscribe function (fits useSyncExternalStore). */
  subscribe(listener: () => void): () => void;
  submit(input: RequestInput, actor: Actor): ActionResult;
  approve(requestId: string, actor: Actor): ActionResult;
  reject(requestId: string, actor: Actor, note?: string): ActionResult;
  /** Plan 38c: the sample doctor cancels or moves their own sample visit (no approval step). */
  doctorCancel(visitId: string, doctorId: string): VisitResult;
  doctorReschedule(visitId: string, doctorId: string, date: string, startTime: string): VisitResult;
  /** Plan 48c: the sample consultation (Doctor sample store). Never sent anywhere. */
  doctorSetStatus(visitId: string, doctorId: string, target: "in_consultation" | "completed"): SampleVisitResult;
  doctorSavePrescription(visitId: string, doctorId: string, medicines: readonly SampleMedicine[]): Done | Refusal;
  /** Plan 38e: sample weekly hours and days off (Doctor sample store). Never sent anywhere. */
  addHours(doctorId: string, block: WeeklyBlock): Done | Refusal;
  updateHours(doctorId: string, from: WeeklyBlock, to: WeeklyBlock): Done | Refusal;
  removeHours(doctorId: string, block: WeeklyBlock): Done | Refusal;
  addDayOff(doctorId: string, input: { startDate: string; endDate: string; reason: string }): (Done & { dayOff: SampleDayOff }) | Refusal;
  removeDayOff(doctorId: string, id: string): Done | Refusal;
  /** Plan 38f: sample notifications (Doctor sample store). */
  markNotificationRead(id: string): Done | Refusal;
  markAllNotificationsRead(): Done;
  /** Expires overdue requests. Screens call it on a timer. */
  tick(): void;
};

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

export function createStaffDemoStore(deps: { now: () => Date; seed: (now: Date) => StaffDemoState }): StaffDemoStore {
  let state = deepFreeze(deps.seed(deps.now()));
  const listeners = new Set<() => void>();

  const commit = (next: StaffDemoState) => {
    if (next === state) return;
    state = deepFreeze(next);
    for (const l of [...listeners]) l();
  };

  /** Expire first, then run the action on the up-to-date state. A refusal may still carry a change. */
  const run = <R extends Done | Refusal>(action: (s: StaffDemoState, now: Date) => R): R => {
    const now = deps.now();
    const current = expireDue(state, now).state;
    const result = action(current, now);
    commit(result.ok ? result.state : (result.state ?? current));
    return result;
  };

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    submit: (input, actor) => run((s, now) => submitRequest(s, input, actor, now)),
    approve: (id, actor) => run((s, now) => approve(s, id, actor, now)),
    reject: (id, actor, note) => run((s, now) => reject(s, id, actor, now, note)),
    doctorCancel: (visitId, doctorId) => run((s, now) => doctorCancelVisit(s, visitId, doctorId, now)),
    doctorReschedule: (visitId, doctorId, date, startTime) =>
      run((s, now) => doctorRescheduleVisit(s, visitId, doctorId, date, startTime, now)),
    doctorSetStatus: (visitId, doctorId, target) => run((s, now) => setSampleVisitStatus(s, visitId, doctorId, target, now)),
    doctorSavePrescription: (visitId, doctorId, medicines) => run((s, now) => saveSamplePrescription(s, visitId, doctorId, medicines, now)),
    addHours: (doctorId, block) => run((s) => addHours(s, doctorId, block)),
    updateHours: (doctorId, from, to) => run((s) => updateHours(s, doctorId, from, to)),
    removeHours: (doctorId, block) => run((s) => removeHours(s, doctorId, block)),
    addDayOff: (doctorId, input) => run((s, now) => addDayOff(s, doctorId, input, now)),
    removeDayOff: (doctorId, id) => run((s) => removeDayOff(s, doctorId, id)),
    markNotificationRead: (id) => run((s) => markRead(s, id)),
    markAllNotificationsRead: () => run((s) => markAllRead(s)),
    tick: () => commit(expireDue(state, deps.now()).state),
  };
}
