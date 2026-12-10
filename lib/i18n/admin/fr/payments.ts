import type en from "../en/payments";

const payments: typeof en = {
  title: "Paiements",
  description:
    "Tous les paiements reçus sur la période, en ligne et à la caisse, avec qui a payé et pour quoi. La date est celle de l'encaissement.",
  filters: {
    provider: "Payé",
    status: "Statut",
    any: "Tous",
    anyStatus: "Tous les statuts",
  },
  provider: {
    PAYSTACK: "En ligne",
    IN_STUDIO: "À la caisse",
  },
  status: {
    SUCCESS: "Reçu",
    REFUNDED: "Remboursé",
    REFUND_PENDING: "Remboursement en cours",
  },
  channel: {
    card: "Carte",
    mobile_money: "Mobile Money",
    bank: "Banque",
    bank_transfer: "Virement",
    ussd: "USSD",
    qr: "QR code",
    apple_pay: "Apple Pay",
    cash: "Espèces",
    card_terminal: "Terminal de paiement",
  },
  for: {
    bookings: "Rendez-vous",
    shop: "Boutique",
    academy: "Académie",
    noshow_fee: "Frais d'absence",
    other: "Autre",
  },
  totals: {
    received: "Encaissé",
    online: "En ligne",
    desk: "À la caisse",
    refunded: "Remboursé",
  },
  cols: {
    when: "Date",
    client: "Client",
    for: "Pour",
    method: "Moyen",
    amount: "Montant",
    status: "Statut",
    reference: "Référence",
  },
  noClient: "Invité",
  emptyTitle: "Aucun paiement sur cette période",
  emptyBody: "Essayez une période plus longue ou retirez les filtres.",
  range: (p) => `${p.from}–${p.to} sur ${p.total}`,
  prev: "Précédent",
  next: "Suivant",
  pagination: "Pages",
  loadError: (p) => `Impossible de charger les paiements. ${p.error}`,
};

export default payments;
