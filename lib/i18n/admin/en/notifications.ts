/** Console notification bell and panel. Titles and bodies come from the API and are shown as sent. */
const notifications = {
  title: "Notifications",
  bellAria: (p: { n: number }) => `Notifications, ${p.n} unread`,
  unread: (p: { n: number }) => `${p.n} unread`,
  caughtUp: "You're all caught up",
  markAllRead: "Mark all read",
  closeAria: "Close notifications",
  noNumber: "Add an admin WhatsApp number in Studio settings to get a one-tap WhatsApp link here.",
  loadFailed: "Couldn't load notifications. We'll try again shortly.",
  emptyTitle: "Nothing new yet",
  emptyBody: "New paid bookings, shop orders and class enrolments will show up here.",
  unreadDot: "Unread",
  kindFallback: "New activity",
  sendOnWhatsApp: "Send on WhatsApp",
  kind: {
    NEW_BOOKING: "New booking",
    NEW_VISIT: "New visit",
    NEW_ORDER: "New shop order",
    NEW_ENROLMENT: "New class enrolment",
    NEW_APPLICATION: "New class application",
  } as Record<string, string>,
  whatsapp: {
    QUEUED: "Sending on WhatsApp",
    SENDING: "Sending on WhatsApp",
    SENT: "Sent on WhatsApp",
    LOGGED: "Logged, not sent",
    SKIPPED: "No WhatsApp number set",
    FAILED: "WhatsApp send failed",
  } as Record<string, string>,
  ago: {
    justNow: "just now",
    minutes: (p: { n: number }) => `${p.n} min ago`,
    hours: (p: { n: number }) => `${p.n} h ago`,
    yesterday: "yesterday",
    days: (p: { n: number }) => `${p.n} days ago`,
  },
};

export default notifications;
