import type en from "../en/clients";

const clients: typeof en = {
  title: "Clients",
  description:
    "Toutes les personnes ayant un compte. Cherchez par nom, e-mail ou téléphone, puis ouvrez une fiche pour voir ses rendez-vous, commandes, formations et paiements.",
  searchLabel: "Rechercher un client",
  searchPlaceholder: "Nom, e-mail ou téléphone",
  count: (p) => (p.n === 1 ? "1 client" : `${p.n} clients`),
  cols: {
    client: "Client",
    bookings: "Rendez-vous",
    lastVisit: "Dernière visite",
    nextVisit: "Prochaine visite",
    spent: "Total payé",
    credit: "Avoir",
    joined: "Inscription",
    tags: "Repères",
  },
  never: "Aucune pour l'instant",
  none: "Aucune prévue",
  student: "Élève",
  idStatus: {
    PENDING_REVIEW: "Pièce à vérifier",
    VERIFIED: "Pièce vérifiée",
    REJECTED: "Pièce refusée",
    EXPIRED_RETENTION: "Pièce supprimée",
  },
  emptyTitle: "Aucun client pour l'instant",
  emptyBody: "Les clients apparaissent ici dès qu'ils créent un compte ou que vous réservez pour eux.",
  noMatchTitle: "Aucun client trouvé",
  noMatchBody: (p) => `Personne ne correspond à « ${p.q} ». Vérifiez l'orthographe, ou essayez une partie du numéro de téléphone.`,
  showMore: (p) => `Afficher plus (${p.n} restants)`,
  loadError: (p) => `Impossible de charger les clients. ${p.error}`,

  profile: {
    back: "Tous les clients",
    bookForClient: "Réserver pour ce client",
    loadError: (p) => `Impossible de charger ce client. ${p.error}`,
    notFound: "Ce client est introuvable. Son compte a peut-être été supprimé.",
    email: "E-mail",
    phone: "Téléphone",
    birthday: "Date de naissance",
    joined: "Client depuis",
    spent: "Total payé",
    credit: "Avoir",
    bookingsCount: "Rendez-vous",
    notes: {
      title: "Notes de l'équipe",
      private: "Réservé à l'équipe. Les clients ne voient jamais ces notes.",
      label: "Notes sur ce client",
      placeholder: "Préférences, points à signaler, comment le contacter…",
      counter: (p) => `${p.n} / ${p.max}`,
      tooLong: (p) => `Les notes doivent faire moins de ${p.max} caractères.`,
      save: "Enregistrer les notes",
      saved: "Notes enregistrées.",
      updated: (p) => `Enregistré le ${p.when}`,
      unsaved: "Modifications non enregistrées",
    },
    bookings: {
      title: "Rendez-vous",
      empty: "Aucun rendez-vous pour l'instant.",
      openDay: "Ouvrir la journée",
    },
    orders: {
      title: "Commandes boutique",
      empty: "Aucune commande boutique pour l'instant.",
      number: (p) => `Commande ${p.number}`,
    },
    enrolments: {
      title: "Formations",
      empty: "Inscrit à aucune formation.",
      balance: (p) => `${p.amount} restant à payer`,
      paid: "Payé en totalité",
    },
    payments: {
      title: "Paiements",
      empty: "Aucun paiement pour l'instant.",
    },
    ids: {
      title: "Pièce d'identité",
      empty: "Aucune pièce envoyée.",
      uploaded: (p) => `Envoyée le ${p.when}`,
    },
  },
};

export default clients;
