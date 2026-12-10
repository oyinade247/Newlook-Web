import type en from "../en/order";

const order: typeof en = {
  status: {
    paid: "Payée",
    waiting: "En attente de paiement",
    refund: "Remboursement lancé",
    failed: "Paiement non abouti",
    expired: "Expirée",
  },
  loading: "Chargement de votre commande",
  loadFailed: "Nous n’avons pas pu charger votre commande.",
  invalid: {
    title: "Ce lien de commande n’est pas valide",
    body: "Il a peut-être été copié en partie seulement. Rouvrez le lien de votre e-mail de reçu, ou écrivez-nous et nous retrouverons votre commande.",
    shop: "Voir la boutique",
  },
  error: { title: "Nous n’avons pas pu charger votre commande", retry: "Réessayer" },
  whatsapp: "Écrivez-nous sur WhatsApp",
  thanksName: (p) => `Merci, ${p.name}`,
  thanks: "Merci pour votre commande",
  yourOrder: "Votre commande",
  order: "Commande",
  paidOn: (p) => `Payée le ${p.date}`,
  items: "Articles",
  shopOrder: "Commande boutique",
  fullList: "La liste complète des produits figure dans votre e-mail de reçu.",
  storeCredit: "Avoir utilisé",
  totalPaid: "Total payé",
  totalDue: "Total à régler",
  receipt: "Reçu",
  waitingTitle: "Nous attendons votre paiement",
  waitingBody: "Si vous l’avez validé dans votre application bancaire ou mobile money, cette page se met à jour toute seule en quelques secondes.",
  finish: "Terminer le paiement",
  notPaid: "Cette commande n’a pas été payée",
  refundBody: "Un remboursement intégral a été lancé sur votre moyen de paiement.",
  releasedBody: "Rien n’a été débité et les produits sont retournés en rayon. N’hésitez pas à commander de nouveau.",
  helpNumber: (p) => `J’ai une question sur ma commande ${p.number}.`,
  help: "J’ai une question sur ma commande en boutique.",
  print: "Imprimer le reçu",
  back: "Retour à la boutique",
};

export default order;
