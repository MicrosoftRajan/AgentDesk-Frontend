/* Doctor helpers for staff screens (plan 35d). The edit rules mirror the server's
updateDoctorBody (doctors.validation.ts); the server stays the authority. Pure, so they are unit-tested. */

export const MAX_SPECIALIZATION = 100;
export const MAX_QUALIFICATION = 200;
export const MAX_EXPERIENCE = 80;
export const MAX_FEE = 99_999_999.99;

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Display order: Monday first, Sunday last. dayOfWeek is 0 = Sunday … 6 = Saturday (clinic time). */
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

type Block = { startTime: string; endTime: string; slotDurationMinutes: number };

export type WeekRow = { dayOfWeek: number; name: string; blocks: Block[] };

/** All seven days, Monday first, blocks sorted by start; a day with no blocks is a day off every week. */
export function weekRows(days: readonly { dayOfWeek: number; blocks: readonly Block[] }[]): WeekRow[] {
  return DISPLAY_ORDER.map((d) => {
    const blocks = days
      .filter((x) => x.dayOfWeek === d)
      .flatMap((x) => x.blocks)
      .slice()
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return { dayOfWeek: d, name: WEEKDAY_NAMES[d]!, blocks };
  });
}

export type DoctorForm = {
  specialization: string;
  qualification: string;
  experienceYears: string;
  consultationFee: string;
  isActive: boolean;
};

export type DoctorFields = {
  specialization: string;
  qualification: string;
  experienceYears: number;
  consultationFee: number;
  isActive: boolean;
};

export type DoctorFormErrors = Partial<Record<keyof DoctorForm, string>>;

export function formFromDoctor(d: DoctorFields): DoctorForm {
  return {
    specialization: d.specialization,
    qualification: d.qualification,
    experienceYears: String(d.experienceYears),
    consultationFee: String(d.consultationFee),
    isActive: d.isActive,
  };
}

const CONTROL = /\p{Cc}/u;

export function validateDoctorForm(f: DoctorForm): DoctorFormErrors {
  const errors: DoctorFormErrors = {};
  const spec = f.specialization.trim();
  if (!spec) errors.specialization = "Enter a specialization";
  else if (spec.length > MAX_SPECIALIZATION || CONTROL.test(spec)) errors.specialization = `Use up to ${MAX_SPECIALIZATION} plain characters`;

  const qual = f.qualification.trim();
  if (!qual) errors.qualification = "Enter a qualification";
  else if (qual.length > MAX_QUALIFICATION || CONTROL.test(qual)) errors.qualification = `Use up to ${MAX_QUALIFICATION} plain characters`;

  const exp = f.experienceYears.trim();
  if (!/^\d{1,2}$/.test(exp) || Number(exp) > MAX_EXPERIENCE) errors.experienceYears = `Enter whole years, 0–${MAX_EXPERIENCE}`;

  const fee = f.consultationFee.trim();
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(fee) || Number(fee) <= 0 || Number(fee) > MAX_FEE) {
    errors.consultationFee = "Enter a fee in rupees above 0, with up to 2 decimals";
  }
  return errors;
}

/** Only the fields that differ from the doctor as loaded. Call after validateDoctorForm passes. */
export function doctorChanges(original: DoctorFields, f: DoctorForm): Partial<DoctorFields> {
  const next: DoctorFields = {
    specialization: f.specialization.trim(),
    qualification: f.qualification.trim(),
    experienceYears: Number(f.experienceYears.trim()),
    consultationFee: Number(f.consultationFee.trim()),
    isActive: f.isActive,
  };
  const changes: Partial<DoctorFields> = {};
  (Object.keys(next) as (keyof DoctorFields)[]).forEach((k) => {
    if (next[k] !== original[k]) Object.assign(changes, { [k]: next[k] });
  });
  return changes;
}

/** Server 400 details ("body.consultationFee") → field names on the form. */
export function mapDoctorServerErrors(details: readonly { path: string; message?: string }[]): DoctorFormErrors {
  const errors: DoctorFormErrors = {};
  const fields: (keyof DoctorForm)[] = ["specialization", "qualification", "experienceYears", "consultationFee", "isActive"];
  for (const d of details) {
    const key = d.path.split(".").pop() as keyof DoctorForm;
    if (fields.includes(key)) errors[key] = d.message ?? "Check this field";
  }
  return errors;
}

/** Distinct specializations, alphabetical, case-insensitive (the server's filter ignores case). */
export function specializationOptions(list: readonly { specialization: string }[]): string[] {
  const seen = new Map<string, string>();
  for (const d of list) {
    const key = d.specialization.trim().toLowerCase();
    if (key && !seen.has(key)) seen.set(key, d.specialization.trim());
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
