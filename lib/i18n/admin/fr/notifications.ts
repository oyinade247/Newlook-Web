import type en from "../en/notifications";

const notifications: typeof en = {
  title: "Notifications",
  bellAria: (p) => `Notifications, ${p.n} non ${p.n < 2 ? "lue" : "lues"}`,
  unread: (p) => `${p.n} non ${p.n < 2 ? "lue" : "lues"}`,
  caughtUp: "Vous êtes à jour",
  markAllRead: "Tout marquer comme lu",
  closeAria: "Fermer les notifications",
  noNumber: "Ajoutez un numéro WhatsApp admin dans les réglages du studio pour avoir ici un lien WhatsApp en un geste.",
  loadFailed: "Impossible de charger les notifications. Nouvel essai dans un instant.",
  emptyTitle: "Rien de nouveau pour l'instant",
  emptyBody: "Les nouvelles réservations payées, commandes boutique et inscriptions aux formations apparaîtront ici.",
  unreadDot: "Non lue",
  kindFallback: "Nouvelle activité",
  sendOnWhatsApp: "Envoyer sur WhatsApp",
  kind: {
    NEW_BOOKING: "Nouvelle réservation",
    NEW_VISIT: "Nouvelle visite",
    NEW_ORDER: "Nouvelle commande boutique",
    NEW_ENROLMENT: "Nouvelle inscription",
    NEW_APPLICATION: "Nouvelle candidature",
  },
  whatsapp: {
    QUEUED: "Envoi sur WhatsApp…",
    SENDING: "Envoi sur WhatsApp…",
    SENT: "Envoyé sur WhatsApp",
    LOGGED: "Enregistré, non envoyé",
    SKIPPED: "Aucun numéro WhatsApp défini",
    FAILED: "Échec de l'envoi WhatsApp",
  },
  ago: {
    justNow: "à l'instant",
    minutes: (p) => `il y a ${p.n} min`,
    hours: (p) => `il y a ${p.n} h`,
    yesterday: "hier",
    days: (p) => `il y a ${p.n} jours`,
  },
};

export default notifications;
