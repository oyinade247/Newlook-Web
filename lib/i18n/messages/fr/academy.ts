import type en from "../en/academy";

const academy: typeof en = {
  page: {
    metaTitle: "Académie",
    title: "Académie",
    intro:
      "Apprenez les cils, les ongles et le piercing auprès d’artistes en activité. Chaque formation comprend un kit de démarrage professionnel, et vous repartez avec un certificat New Look.",
  },
  cohorts: {
    empty: "Aucune session n’est ouverte aux inscriptions pour le moment. Les nouvelles dates sont annoncées sur Instagram.",
    classFull: "Session complète",
    seatsLeft: (p) => `${p.n} ${p.n < 2 ? "place restante" : "places restantes"}`,
    seatsOpen: (p) => `${p.n} ${p.n < 2 ? "place disponible" : "places disponibles"} sur ${p.capacity}`,
    kitsError: "Impossible de charger les kits de démarrage de cette session.",
    oneToOne: "en individuel",
    smallGroup: "en petit groupe",
    disciplineFormat: (p) => `${p.discipline}, ${p.format}`,
    starts: (p) => `Début le ${p.date}`,
    seatsTaken: "Places occupées",
    hideOptions: "Masquer les options",
    from: (p) => `À partir de ${p.amount}`,
    loadingKits: "Chargement des kits de démarrage…",
    yourKit: "Votre kit de démarrage",
    howToPay: "Votre mode de paiement",
    depositToday: (p) => `Acompte de ${p.amount} aujourd’hui`,
    depositHint: "Solde à régler avant le premier jour",
    fullToday: (p) => `Payer ${p.amount} aujourd’hui`,
    fullHint: "Plus rien à payer ensuite",
    reserve: "Réserver ma place",
  },
};

export default academy;
