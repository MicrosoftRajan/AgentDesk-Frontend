import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { favouritesReducer, initialFavourites } from "../src/features/appointments/lib/directory.ts";

const SRC = join(import.meta.dirname, "../src");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");

const STAFF_SKELETONS = "features/staff/components/skeletons";
const PATIENT_SKELETONS = "features/patients/components/skeletons";

describe("screen skeletons (plan 60)", () => {
  it("every skeleton group carries a 'Loading …' label and no personal data", () => {
    for (const dir of [STAFF_SKELETONS, PATIENT_SKELETONS]) {
      for (const f of readdirSync(join(SRC, dir))) {
        const src = read(join(dir, f));
        const labels = [...src.matchAll(/label(?:=|: | = )"([^"]+)"/g)].map((m) => m[1]);
        // A component may instead require its caller to name what is loading (checked below).
        assert.ok(labels.length > 0 || /\blabel: string;/.test(src), `${f} has no loading label`);
        for (const l of labels) assert.match(l, /^Loading /, `${f}: "${l}"`);
        // Skeletons never render data: no hooks, no API calls, no fixtures.
        assert.doesNotMatch(src, /from "\.\.\/\.\.\/(api|hooks|fixtures|demo)\//, f);
        assert.doesNotMatch(src, /\buse(Remote|Sections|Appointment|Patient|Doctor)/, f);
      }
    }
  });

  it("every label a screen passes to a skeleton starts with 'Loading'", () => {
    const walk = (dir: string): string[] =>
      readdirSync(join(SRC, dir), { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : [],
      );
    let seen = 0;
    for (const f of walk("features")) {
      for (const m of read(f).matchAll(/<\w*Skeleton\w*\b[^>]*?\blabel="([^"]+)"/gs)) {
        seen++;
        assert.match(m[1]!, /^Loading /, `${f}: "${m[1]}"`);
      }
    }
    assert.ok(seen >= 15, `only ${seen} labelled skeletons found`);
  });

  it("the profile screens show a skeleton, not a spinner", () => {
    for (const f of ["features/patients/components/PatientProfileScreen.tsx", "features/patients/components/profile/PatientEditScreen.tsx"]) {
      const src = read(f);
      assert.doesNotMatch(src, /ActivityIndicator/, f);
      assert.match(src, /status === "loading" \? \(\s*<Profile(Details|Form)Skeleton \/>/, f);
    }
  });

  it("detail screens use the structured skeleton instead of the two generic blocks", () => {
    for (const f of [
      "features/staff/components/appointments/StaffAppointmentScreen.tsx",
      "features/staff/components/patients/PatientRecordScreen.tsx",
      "features/staff/components/doctors/DoctorRecordScreen.tsx",
      "features/staff/components/change-requests/ChangeRequestDetailScreen.tsx",
      "features/staff/components/doctor/appointments/DoctorAppointmentScreen.tsx",
      "features/staff/components/doctor/patients/DoctorPatientScreen.tsx",
      "features/staff/components/doctor/requests/DoctorRequestScreen.tsx",
    ]) {
      const src = read(f);
      assert.match(src, /<DetailScreenSkeleton pad=\{pad\}/, f);
      assert.doesNotMatch(src, /<Skeleton className="h-8 w-1\/2" \/>/, f);
    }
  });

  it("skeletons show only on a first load, never during a background refresh", () => {
    const body = read("features/staff/components/SectionCard.tsx");
    assert.match(body, /if \(section\.status === "loading"\) return skeleton \?\? <SkeletonText/);
    // Errors and empty states keep their own branches.
    assert.match(body, /if \(section\.status === "error"\) return <SectionError/);
    assert.match(body, /return <EmptyState/);
    // A refresh shows the header spinner, never a skeleton.
    assert.match(body, /\{refreshing \? <ActivityIndicator/);
    for (const dir of [STAFF_SKELETONS, PATIENT_SKELETONS]) {
      for (const f of readdirSync(join(SRC, dir))) assert.doesNotMatch(read(join(dir, f)), /refreshing/, f);
    }
  });

  it("staff lists pass row-shaped skeletons to SectionBody", () => {
    const uses: Record<string, RegExp> = {
      "features/staff/components/appointments/AppointmentsScreen.tsx": /skeleton=\{<AppointmentRowsSkeleton/,
      "features/staff/components/doctor/appointments/DoctorAppointmentsScreen.tsx": /skeleton=\{<AppointmentRowsSkeleton/,
      "features/staff/components/patients/PatientsScreen.tsx": /<PersonRowsSkeleton/,
      "features/staff/components/doctors/DoctorsScreen.tsx": /<PersonRowsSkeleton/,
      "features/staff/components/team/StaffListScreen.tsx": /<PersonRowsSkeleton/,
      "features/staff/components/change-requests/ChangeRequestsScreen.tsx": /skeleton=\{<RequestRowsSkeleton/,
      "features/staff/components/DashboardSections.tsx": /skeleton=\{<AppointmentRowsSkeleton/,
    };
    for (const [f, re] of Object.entries(uses)) assert.match(read(f), re, f);
  });

  it("synchronous demo screens get no skeleton (no fake delay)", () => {
    for (const f of [
      "features/staff/components/approvals/ApprovalsScreen.tsx",
      "features/staff/components/doctor/notifications/DoctorNotificationsScreen.tsx",
    ]) {
      assert.doesNotMatch(read(f), /Skeleton/, f);
    }
  });
});

describe("favourites keep their hearts during a live refresh (plan 60)", () => {
  const ready = favouritesReducer(initialFavourites, { type: "loaded", ids: ["d1"] });

  it("a refetch does not drop back to loading", () => {
    const refetching = favouritesReducer(ready, { type: "loading" });
    assert.equal(refetching.status, "ready");
    assert.deepEqual(refetching.ids, ["d1"]);
  });

  it("a failed background refetch keeps what is on screen", () => {
    const failed = favouritesReducer(favouritesReducer(ready, { type: "loading" }), { type: "loadFailed" });
    assert.equal(failed.status, "ready");
    assert.deepEqual(failed.ids, ["d1"]);
  });

  it("only the very first load shows loading", () => {
    assert.equal(favouritesReducer(initialFavourites, { type: "loading" }).status, "loading");
  });
});
