import { useMemo } from "react";

import { getStaffMember, listStaff } from "../api/staff";
import type { StaffRole } from "../lib/team";
import { useSections } from "./useSections";

/* Data hooks for the Staff screens (plan 40). Memory only. Staff accounts have no live event, so
the list and the detail load on open and on Retry. */

const NONE = [] as const;

export function useStaffDirectory(search: string, role: StaffRole | undefined, page: number) {
  const term = search.trim() || undefined;
  const loaders = useMemo(() => ({ list: () => listStaff({ search: term, role, page }) }), [term, role, page]);
  return useSections(loaders, NONE).sections.list;
}

export function useStaffMemberRecord(id: string) {
  const loaders = useMemo(() => ({ member: () => getStaffMember(id) }), [id]);
  return useSections(loaders, NONE).sections.member;
}
