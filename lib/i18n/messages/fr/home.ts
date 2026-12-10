import type en from "../en/home";

const home: typeof en = {
  metaTitle: "New Look Spa, Abidjan",
  metaDescription:
    "Onglerie, extensions de cils, piercing et soins spa à Abidjan, produits professionnels, et une académie qui forme les artistes beauté.",

  defaultHeadline: "La beauté qui prend son temps.",
  defaultSub:
    "Onglerie, extensions de cils, piercing et soins spa à Abidjan, les produits que nous utilisons, et une académie qui forme les artistes de demain.",

  hero: {
    book: "Réserver un soin",
    shop: "Voir la boutique",
    lotus: "Lotus New Look Spa",
  },

  ribbon: ["Ongles", "Cils", "Piercing", "Rituels spa", "L'académie"],
  ribbonAcademy: "L'académie",

  treatments: {
    eyebrow: "Tous vos rituels, un seul studio",
    title: "Nos soins",
    lede: "Chaque cabine est entièrement stérilisée entre deux clients. La durée indiquée est le temps passé avec votre spécialiste.",
    fullMenu: "Toutes les prestations",
  },

  tiles: {
    count: (p) => `${p.n} ${p.n < 2 ? "soin" : "soins"}`,
    from: (p) => `à partir de ${p.amount}`,
  },

  shop: {
    eyebrow: "La boutique",
    title: "Le rituel, chez vous",
    lede: "Les produits que nos artistes utilisent au studio, à retirer lors de votre prochaine visite.",
    visit: "Voir la boutique",
  },

  academy: {
    eyebrow: "L'académie New Look",
    title: "Formez-vous avec nous",
    lede: "Des sessions en petits groupes, au cœur du studio, avec un kit de démarrage professionnel inclus.",
    classesOpen: "Sessions ouvertes",
    seatsLeft: "Places restantes",
    seeAll: "Voir toutes les sessions",
  },

  cta: {
    title: "Une heure rien que pour vous.",
    lede: "Choisissez un soin, le créneau qui vous convient, et réservez-le avec un petit acompte. Votre cabine vous attendra.",
    book: "Réserver un soin",
    whatsapp: "Écrire au studio sur WhatsApp",
    joinClass: "Rejoindre une session",
  },

  lookbook: {
    eyebrow: "Le lookbook",
    title: "Tout droit du studio",
    lede: "De vraies réalisations de notre onglerie et de nos cabines spa à Cocody. Un coup de cœur ? Réservez et montrez la photo à votre artiste.",
    bookNow: "Réserver",
    filterLabel: "Filtrer le lookbook",
    all: "Tout",
    groups: {
      NAILS: "Ongles",
      SPA: "Spa",
      LASHES: "Cils",
      PIERCING: "Piercing",
      RETAIL: "Après-soin",
      STUDIO: "Studio",
    },
    loveTitle: "Un look vous plaît ?",
    loveText: "Choisissez un soin et un créneau, puis montrez la photo à votre artiste le jour J.",
    fullMenu: "Toutes les prestations",
  },

  reel: {
    eyebrow: "Photos et courtes vidéos de nos artistes",
    title: "Nos réalisations",
    lede: "De vrais soins, filmés et photographiés dans notre studio de Cocody. Trouvez le look qui vous plaît et réservez-le en quelques clics.",
    filterLabel: "Filtrer les réalisations par soin",
    all: "Tout",
    of: (p) => ` sur ${p.n}`,
    show: (p) => `Afficher ${p.title}`,
    piece: (p) => `la réalisation ${p.n}`,
    bookNow: "Réserver",
    bookLine: (p) => `Réserver : ${p.name}`,
    categories: {
      NAILS: { label: "Ongles", book: "Réserver pour les ongles" },
      LASHES: { label: "Cils", book: "Réserver une pose de cils" },
      FACIALS: { label: "Soins du visage", book: "Réserver un soin du visage" },
      SPA: { label: "Spa", book: "Réserver un rituel spa" },
      PIERCING: { label: "Piercing", book: "Réserver un piercing" },
    },
    videoFallback: "Vidéo du studio",
    play: (p) => `Lire la vidéo : ${p.label}`,
    pause: (p) => `Mettre en pause la vidéo : ${p.label}`,
  },

  footer: {
    hours: "Horaires d'ouverture",
    talk: "Nous contacter",
    whatsapp: "Écrire au studio sur WhatsApp",
    noWhatsapp: "Passez au studio ou réservez en ligne à tout moment.",
    instagram: "Suivez-nous sur Instagram",
    tiktok: "Retrouvez-nous sur TikTok",
  },

  offline:
    "Les disponibilités ne peuvent pas être chargées pour le moment. Actualisez dans un instant, ou écrivez au studio sur WhatsApp.",
};

export default home;
