import { Pressable, View } from "react-native";

import { Badge, Icon, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatVisit } from "../../../../patients/lib/clinic-time";
import type { AppointmentStatus } from "../../../api/types";
import { StatusBadge } from "../../StatusBadge";

export type VisitRow = { id: string; date: string; startTime: string; status: AppointmentStatus; reason: string | null };

/** A list of one patient's visits: time, reason and status. Rows open the visit. No doctor column (all are the doctor's own). */
export function VisitRows({ rows, today, onOpen, sample }: { rows: readonly VisitRow[]; today: string; onOpen: (id: string) => void; sample?: boolean }) {
  return (
    <View accessibilityRole="list">
      {rows.map((v, i) => (
        <Pressable
          key={v.id}
          accessibilityRole="button"
          accessibilityLabel={`${sample ? "Sample visit, " : ""}${formatVisit(v.date, v.startTime, today)}. Open`}
          onPress={() => onOpen(v.id)}
          className={cn(
            "flex-row items-center gap-3 px-5 py-3 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent",
            i > 0 && "border-t border-border",
          )}
        >
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
              {formatVisit(v.date, v.startTime, today)}
            </Text>
            {v.reason ? (
              <Text variant="caption" numberOfLines={1}>
                {v.reason}
              </Text>
            ) : null}
          </View>
          {sample ? <Badge label="Sample" tone="neutral" /> : null}
          <StatusBadge status={v.status} />
          <Icon name="chevron-right" size="sm" tone="tertiary" />
        </Pressable>
      ))}
    </View>
  );
}
