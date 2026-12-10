import type en from "../en/shop";

const shop: typeof en = {
  metaTitle: "Boutique",
  page: {
    eyebrow: "La boutique New Look",
    title: "Le rituel, chez vous",
    lede: "Soins après prestation et produits professionnels, choisis par nos artistes. Commandez en ligne et retirez au studio.",
  },
  line: {
    NEWLOOK_SIGNATURE: "Signature New Look",
    WHITE_LABEL_PRO: "Gamme pro",
    ACADEMY_SUPPLY: "Fournitures académie",
  },
  search: {
    label: "Rechercher dans la boutique",
    placeholder: "Huiles, soins des cils, après-soin…",
    clear: "Effacer",
    try: "Essayez",
    searching: "Recherche…",
    matches: (p) => `${p.n} ${p.n < 2 ? "produit correspond" : "produits correspondent"} à « ${p.q} »`,
    count: (p) => `${p.n} ${p.n < 2 ? "produit" : "produits"}`,
    failedTitle: "Impossible de joindre la boutique pour le moment.",
    failedBody: "Vérifiez votre connexion et réessayez. Tous nos produits sont aussi en rayon au studio, à Cocody.",
    noneTitle: (p) => `Aucun résultat pour « ${p.q} » pour l’instant.`,
    noneBody:
      "Essayez un mot plus court ou l’une des suggestions ci-dessus, ou parcourez toute la gamme. Nos artistes peuvent aussi vous mettre un produit de côté pour votre prochaine visite.",
    showAll: "Voir tous les produits",
    empty: "De nouveaux produits arrivent bientôt. Demandez au studio tout ce dont vous avez besoin aujourd’hui.",
  },
  stock: {
    soldOut: "Épuisé",
    onlyLeft: (p) => `Plus que ${p.n}`,
    inStock: "En stock",
  },
  card: {
    photoSoon: "Photo bientôt disponible",
    photos: (p) => `${p.n} photos`,
    sizeFor: (p) => `Format pour ${p.name}`,
    addToBag: (p) => `Ajouter ${p.name} au panier`,
  },
  product: {
    breadcrumb: "Fil d’Ariane",
    shop: "Boutique",
    collect: "Commandez en ligne et retirez au studio à Cocody, ou lors de votre prochain rendez-vous.",
    chosen: "Choisis et utilisés chaque jour au studio par nos artistes.",
    more: "Aussi dans la boutique",
  },
  gallery: {
    photosSoon: "Photos bientôt disponibles",
    choose: "Choisir une photo",
    show: (p) => `Voir la photo ${p.i} sur ${p.n}`,
    photosOf: (p) => `Photos de ${p.name}`,
    photoAlt: (p) => `${p.name}, photo ${p.i}`,
    counter: (p) => `${p.i} sur ${p.n}`,
  },
  buy: {
    each: (p) => `${p.price} l’unité`,
    size: "Format",
    quantity: "Quantité",
    fewer: "Un de moins",
    more: "Un de plus",
    added: "Ajouté au panier",
    soldOut: "Épuisé",
    allInBag: "Tout est dans votre panier",
    add: "Ajouter au panier",
    viewBag: "Voir le panier",
    backSoon: "Demandez au studio : nous vous préviendrons dès son retour.",
    inBag: (p) => `Vous en avez ${p.n} dans votre panier.`,
  },
};

export default shop;
