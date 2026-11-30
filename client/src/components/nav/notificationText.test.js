import { describe, expect, it } from "vitest";
import { dictionaries } from "@/i18n/t";

// The server's list, copied from NOTIFICATION_TYPES in server/src/models/Notification.js. If the server adds a
// type, add it here and its line in i18n/en and i18n/hi notifications.json, or the bell shows a raw key.
const SERVER_TYPES = [
  "status_changed",
  "on_hold",
  "resumed",
  "sla_breached",
  "sla_escalated",
  "sla_escalated_state",
  "sla_respond_overdue",
  "issue_supported",
  "issue_assigned_to_you",
];
// "issue_supported" -> "notifications.type.issueSupported", as NotificationMenu builds it.
const keyOf = (type) => `notifications.type.${type.replace(/_(\w)/g, (_, c) => c.toUpperCase())}`;

describe("notification texts", () => {
  it.each(["en", "hi"])("every type the server sends has a line in %s", (lang) => {
    const missing = SERVER_TYPES.map(keyOf).filter((key) => !dictionaries[lang][key]);
    expect(missing).toEqual([]);
  });
});
