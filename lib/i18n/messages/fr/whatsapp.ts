import type en from "../en/whatsapp";

const whatsapp: typeof en = {
  trigger: "Discuter avec le studio sur WhatsApp",
  greeting: (p) => (p.name ? `Bonjour ${p.name}, comment pouvons-nous vous aider ?` : "Bonjour, comment pouvons-nous vous aider ?"),
  answers: "L'équipe du studio répond sur WhatsApp, généralement dans l'heure.",
  close: "Fermer l'assistant WhatsApp",
  context: {
    product: (p) => `Nous mentionnerons ${p.product} pour que l'équipe sache ce que vous regardez.`,
    academy: "Nous mentionnerons l'académie pour que la bonne personne vous réponde.",
    other: "Choisissez un sujet, nous préparons le message pour vous.",
  },
  topicsLabel: "Sujets",
  topics: {
    booking: { label: "Prendre ou modifier un rendez-vous", hint: "Nouvelle visite, autre horaire ou annulation" },
    order: { label: "Une commande en boutique", hint: "Stock, retrait ou un achat effectué" },
    academy: { label: "Formations et paiement en plusieurs fois", hint: "Dates, kits de démarrage et paiement en deux fois" },
    prices: { label: "Tarifs", hint: "Le prix d'un soin ou d'un produit" },
  },
  opensNewTab: (p) => `${p.label} : ouvre WhatsApp dans un nouvel onglet`,
  other: { label: "Autre chose", hint: "Écrivez votre propre question" },
  yourQuestion: "Votre question",
  placeholder: "Par exemple : puis-je venir avec ma fille à mon rendez-vous cils ?",
  backToTopics: "Retour aux sujets",
  send: "Envoyer sur WhatsApp",

  msg: {
    hello: (p) => (p.name ? `Bonjour New Look Spa, c'est ${p.name}.` : "Bonjour New Look Spa."),
    booking: "Je souhaiterais prendre ou modifier un rendez-vous.",
    wasLookingAt: (p) => `Je regardais ${p.product}.`,
    wasOnAcademy: "J'étais sur la page de l'académie.",
    orderProduct: (p) => `J'ai une question sur la commande de ${p.product}.`,
    order: "J'ai une question au sujet d'une commande en boutique.",
    orderStarterKit: "C'est pour un kit de démarrage de l'académie.",
    academy: "J'aimerais en savoir plus sur les formations de la New Look Academy et les possibilités de paiement en plusieurs fois.",
    alsoLookingAt: (p) => `Je regardais aussi ${p.product}.`,
    priceProduct: (p) => `Pourriez-vous m'indiquer le prix de ${p.product} ?`,
    priceAcademy: "Pourriez-vous m'indiquer les tarifs des formations de la New Look Academy ?",
    prices: "Pourriez-vous m'envoyer vos tarifs ?",
    lookingAtProduct: (p) => `Je regarde ${p.product}.`,
    lookingAtAcademy: "Je regarde la New Look Academy.",
    question: "J'ai une question.",
  },
};

export default whatsapp;
