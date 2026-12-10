import type en from "../en/cart";

const cart: typeof en = {
  yourBag: "Votre panier",
  openAria: (p) => `Ouvrir votre panier, ${p.n} ${p.n < 2 ? "article" : "articles"}`,
  empty: "Votre panier est vide. Choisissez un soin, un produit ou une place à l'académie pour commencer.",
  collected: (p) => `${p.variant}, à retirer au studio`,
  oneFewer: (p) => `Un de moins : ${p.name}`,
  oneMore: (p) => `Un de plus : ${p.name}`,
  starts: (p) => `Début le ${p.date}`,
  planSplit: "acompte maintenant, solde avant le premier jour",
  planFull: "payé en totalité",
  dueToday: "À payer aujourd'hui",
  checkout: "Passer commande",
  noAccountShop: "Pas besoin de compte pour les achats en boutique.",
  accountNeeded: "Un compte est nécessaire pour les rendez-vous et l'académie.",
  visit: {
    changeTime: "Changer l’horaire",
    title: (p) => `Votre visite, ${p.n} soins`,
    withYouThen: (p) => `${p.duration} de soin, puis ${p.buffer} min de stérilisation`,
    doneBy: "Fin à",
    inAll: (p) => `, ${p.duration} au total`,
    namePrefix: (p) => `${p.name} : `,
    payDeposit: "Payer l'acompte maintenant, le solde au studio",
  },
};

export default cart;
