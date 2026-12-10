import type en from "../en/today";

const today: typeof en = {
  title: "Aujourd'hui",
  description: "Les rendez-vous du jour. Enregistrez les arrivées, commencez et terminez les soins, et voyez qui doit encore signer.",
  bookForCustomer: "Réserver pour un client",
  previousDayAria: "Jour précédent",
  previous: "Précédent",
  next: "Suivant",
  daySuffix: "",
  day: "Jour",
  nextDay: "Jour suivant",
  backToToday: "Revenir à aujourd'hui",
  nextDayAria: "Jour suivant",
  specialist: "Esthéticienne",
  wholeTeam: "Toute l'équipe",
  todayHeading: (p) => `Aujourd'hui, ${p.day}`,
  refresh: "Actualiser",
  bookingFallback: (p) => `Réservation ${p.ref}`,
  package: "Forfait",
  treatment: "Soin",
  teamMember: "Membre de l'équipe",
  summary: {
    booked: "Réservés",
    checkedIn: "Arrivés",
    completed: "Terminés",
    noShows: "Absences",
  },
  columns: {
    time: "Horaire",
    customer: "Client",
    treatment: "Soin",
    status: "Statut",
    price: "Prix",
    next: "Étape suivante",
  },
  to: (p) => ` – ${p.end}`,
  with: (p) => `avec ${p.name}`,
  problem: (p) => `${p.who} : ${p.message}`,
  empty: {
    staffTitle: "Aucun rendez-vous avec cette esthéticienne",
    dayTitle: "Aucun rendez-vous ce jour-là",
    staffBody: "Affichez toute l'équipe, ou consultez un autre jour.",
    dayBody: "Consultez le jour suivant, ou réservez un client sans rendez-vous depuis le site.",
  },
};

export default today;
