import type en from "../en/compliance";

const compliance: typeof en = {
  title: "Consentement et identité",
  description:
    "Vérifiez les pièces d'identité et examinez les formulaires de consentement qui demandent l'avis d'une praticienne. L'arrivée du client ne peut pas être enregistrée pour ces soins tant que les deux ne sont pas validés.",
  refresh: "Actualiser",
  treatment: "Soin",
  customer: "Client",
  tabs: {
    ids: "Pièces à vérifier",
    forms: "Formulaires à examiner",
    recent: "Vérifiés récemment",
  },
  columns: {
    customer: "Client",
    document: "Document",
    dob: "Date de naissance",
    sent: "Envoyée le",
    flags: "Réponses à examiner",
    appointment: "Rendez-vous",
    signed: "Signé le",
    check: "Vérification",
    outcome: "Résultat",
    when: "Date",
  },
  checkId: "Vérifier",
  seeForm: "Voir le formulaire",
  notOnSheet: "Pas au planning",
  kindId: "Pièce d'identité",
  kindForm: "Formulaire de consentement",
  checked: "Vérifié",
  empty: {
    idsTitle: "Aucune pièce d'identité en attente",
    idsBody: "Les nouvelles pièces apparaissent ici dès qu'un client en envoie une. Passez ensuite aux formulaires de consentement.",
    idsAction: "Examiner les formulaires",
    formsTitle: "Aucun formulaire à examiner",
    formsBody: "Les formulaires avec une réponse santé signalée arrivent ici pour une praticienne. Tous les autres sont validés automatiquement.",
    formsAction: "Voir les vérifications récentes",
    recentTitle: "Rien de vérifié pour l'instant",
    recentBody: "Les pièces vérifiées et les formulaires examinés apparaissent ici.",
    recentAction: "Vérifier les pièces",
  },
};

export default compliance;
