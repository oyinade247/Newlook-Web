import type en from "../en/services";

const services: typeof en = {
  title: "Prestations",
  intro: "Choisissez un soin pour voir les créneaux libres. Les prix s'entendent par visite et incluent la stérilisation de votre cabine.",
  menu: {
    empty: "Notre carte des soins est en préparation. Revenez bientôt ou écrivez au studio.",
    tabsAria: "Type de soin",
    sterileIncluded: ", stérilisation incluse",
    deposit: (p) => `, acompte de ${p.pct} % à la réservation`,
    book: "Réserver",
    linkUnavailable: "Ce soin ne peut pas être réservé en ligne pour le moment. Choisissez-en un autre ci-dessous ou écrivez au studio.",
    dismiss: "Fermer",
  },
};

export default services;
