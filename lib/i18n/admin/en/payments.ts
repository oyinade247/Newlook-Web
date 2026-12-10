/** Console: payments received (app/admin/payments), also used for payment rows on a client profile. */
const payments = {
  title: "Payments",
  description: "Every payment received in the period, online and at the desk, with who paid and what it was for. Dates are the day the money came in.",
  filters: {
    provider: "Paid",
    status: "Status",
    any: "All",
    anyStatus: "Any status",
  },
  provider: {
    PAYSTACK: "Online",
    IN_STUDIO: "At the desk",
  } as Record<string, string>,
  status: {
    SUCCESS: "Received",
    REFUNDED: "Refunded",
    REFUND_PENDING: "Refund pending",
  } as Record<string, string>,
  channel: {
    card: "Card",
    mobile_money: "Mobile Money",
    bank: "Bank",
    bank_transfer: "Bank transfer",
    ussd: "USSD",
    qr: "QR code",
    apple_pay: "Apple Pay",
    cash: "Cash",
    card_terminal: "Card machine",
  } as Record<string, string>,
  for: {
    bookings: "Bookings",
    shop: "Shop",
    academy: "Academy",
    noshow_fee: "Missed appointment fee",
    other: "Other",
  } as Record<string, string>,
  totals: {
    received: "Received",
    online: "Online",
    desk: "At the desk",
    refunded: "Refunded",
  },
  cols: {
    when: "When",
    client: "Client",
    for: "For",
    method: "Method",
    amount: "Amount",
    status: "Status",
    reference: "Reference",
  },
  noClient: "Guest",
  emptyTitle: "No payments in this period",
  emptyBody: "Try a longer period or clear the filters.",
  range: (p: { from: number; to: number; total: number }) => `${p.from}–${p.to} of ${p.total}`,
  prev: "Previous",
  next: "Next",
  pagination: "Pages",
  loadError: (p: { error: string }) => `Couldn't load payments. ${p.error}`,
};

export default payments;
