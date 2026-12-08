/// <reference types="node" />
/* Patient notifications (plan 39b). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { formatNotificationTime, NOTIFICATION_ICONS, unreadLabel } from "../src/features/patients/lib/notifications.ts";

const read = (p: string) => readFileSync(p, "utf8");

describe("notification helpers (39b)", () => {
  it("formats the time in India time, relative to the clinic day", () => {
    const now = new Date("2026-11-26T10:00:00Z"); // 15:30 IST
    assert.equal(formatNotificationTime("2026-11-26T10:40:00Z", now), "Today, 4:10 PM");
    assert.equal(formatNotificationTime("2026-11-25T03:35:00Z", now), "Yesterday, 9:05 AM");
    assert.equal(formatNotificationTime("2026-11-20T06:30:00Z", now), "Fri, 20 Nov, 12:00 PM");
    // 18:40 UTC on the 25th is 00:10 IST on the 26th: "Today", not yesterday.
    assert.equal(formatNotificationTime("2026-11-25T18:40:00Z", now), "Today, 12:10 AM");
  });

  it("badge: nothing at zero, the number up to 99, then 99+", () => {
    assert.deepEqual(unreadLabel(0), { badge: null, a11y: "Notifications" });
    assert.deepEqual(unreadLabel(3), { badge: "3", a11y: "Notifications, 3 unread" });
    assert.equal(unreadLabel(150).badge, "99+");
  });

  it("has an icon for every server notification type, including completed", () => {
    assert.deepEqual(Object.keys(NOTIFICATION_ICONS).sort(), [
      "action_pending",
      "booked",
      "cancelled",
      "change_request",
      "change_request_decided",
      "completed",
      "confirmation_needed",
      "patient_responded",
      "proposal_withdrawn",
      "reassigned",
      "reminder",
      "rescheduled",
    ]);
    assert.equal(NOTIFICATION_ICONS.completed, "check-circle");
  });
});

describe("notifications wiring (39b)", () => {
  it("the API client uses the three server routes and names no user", () => {
    const api = read("src/features/patients/api/notifications.ts");
    assert.match(api, /`\/api\/v1\/notifications\$\{query\(/);
    assert.match(api, /\/api\/v1\/notifications\/\$\{encodeURIComponent\(id\)\}\/read`, \{ method: "PATCH", body: \{\} \}/);
    assert.match(api, /"\/api\/v1\/notifications\/read-all", \{ method: "POST", body: \{\} \}/);
    assert.ok(!/userId|profileId/.test(api));
  });

  it("the live client understands notifications.changed", () => {
    // Plan 46a moved the event parser to protocol.ts; LiveProvider uses it.
    assert.match(read("src/shared/live/protocol.ts"), /case "notifications\.changed":/);
    assert.match(read("src/shared/live/LiveProvider.tsx"), /parseEvent\(message\.data\)/);
    assert.match(read("src/features/patients/hooks/useNotifications.ts"), /useLiveEvent\("notifications\.changed", remote\.refresh\)/);
  });

  it("the route shows real notifications outside demo mode; nothing is stored on the device", () => {
    const route = read("src/app/patient/notifications.tsx");
    assert.match(route, /<NotificationsScreen \/>/);
    assert.ok(!/PendingScreen/.test(route));
    for (const f of [
      "src/features/patients/components/notifications/NotificationsScreen.tsx",
      "src/features/patients/hooks/useNotifications.ts",
      "src/features/patients/api/notifications.ts",
      "src/features/patients/components/shell/NotificationButton.tsx",
    ]) {
      assert.ok(!/AsyncStorage|localStorage|SecureStore|console\./.test(read(f)), f);
    }
  });

  it("the bell asks for no count in demo mode", () => {
    assert.match(read("src/features/patients/components/shell/NotificationButton.tsx"), /useUnreadCount\(!DEMO_MODE\)/);
  });
});
