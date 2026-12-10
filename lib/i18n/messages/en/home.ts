const home = {
  metaTitle: "New Look Spa, Abidjan",
  metaDescription:
    "Nails, lash extensions, piercing and spa treatments in Abidjan, professional products, and an academy that trains beauty artists.",

  /** Used only when the studio hasn't set its own headline/subheadline in branding. */
  defaultHeadline: "Beauty that takes its time.",
  defaultSub:
    "Nails, lash extensions, piercing and spa care in Abidjan, plus the products we use and an academy that trains the next artists.",

  hero: {
    book: "Book a treatment",
    shop: "Shop the range",
    lotus: "New Look Spa lotus",
  },

  ribbon: ["Nails", "Lashes", "Piercing", "Spa rituals", "The academy"],
  ribbonAcademy: "The academy",

  treatments: {
    eyebrow: "Every ritual, one studio",
    title: "Treatments",
    lede: "Every room is fully sterilised between clients. The time shown is the time you spend with your specialist.",
    fullMenu: "Full menu",
  },

  tiles: {
    count: (p: { n: number }) => `${p.n} ${p.n === 1 ? "treatment" : "treatments"}`,
    from: (p: { amount: string }) => `from ${p.amount}`,
  },

  shop: {
    eyebrow: "From the shop",
    title: "Take the ritual home",
    lede: "The products our artists use in the studio, ready to collect at your next visit.",
    visit: "Visit the shop",
  },

  academy: {
    eyebrow: "The New Look academy",
    title: "Train with us",
    lede: "Small classes taught in the working studio, with a professional starter kit included.",
    classesOpen: "Classes open",
    seatsLeft: "Seats left",
    seeAll: "See every class",
  },

  cta: {
    title: "An hour that is only yours.",
    lede: "Choose a treatment, pick a time that suits you, and hold it with a small deposit. We will have your room ready.",
    book: "Book a treatment",
    whatsapp: "WhatsApp the studio",
    joinClass: "Join a class",
  },

  lookbook: {
    eyebrow: "The lookbook",
    title: "Fresh from the studio",
    lede: "Real sets from our nail bar and spa rooms in Cocody. See something you love? Book it and show your artist the photo.",
    bookNow: "Book now",
    filterLabel: "Filter the lookbook",
    all: "All",
    groups: {
      NAILS: "Nails",
      SPA: "Spa",
      LASHES: "Lashes",
      PIERCING: "Piercing",
      RETAIL: "Aftercare",
      STUDIO: "Studio",
    } as Record<string, string>,
    loveTitle: "Love one of these looks?",
    loveText: "Pick a treatment and a time, then show your artist the photo on the day.",
    fullMenu: "See the full menu",
  },

  reel: {
    eyebrow: "Photos and short films from our artists",
    title: "See the work",
    lede: "Real treatments, filmed and photographed in our Cocody studio. Find the look you love, then book it in a few taps.",
    filterLabel: "Filter the showcase by treatment",
    all: "All",
    /** Follows the current piece number: "01 of 05". */
    of: (p: { n: string }) => ` of ${p.n}`,
    show: (p: { title: string }) => `Show ${p.title}`,
    piece: (p: { n: number }) => `piece ${p.n}`,
    bookNow: "Book now",
    bookLine: (p: { name: string }) => `Book ${p.name}`,
    categories: {
      NAILS: { label: "Nails", book: "Book nails" },
      LASHES: { label: "Lashes", book: "Book lashes" },
      FACIALS: { label: "Facials", book: "Book a facial" },
      SPA: { label: "Spa", book: "Book a spa ritual" },
      PIERCING: { label: "Piercing", book: "Book a piercing" },
    },
    videoFallback: "Studio video",
    play: (p: { label: string }) => `Play video: ${p.label}`,
    pause: (p: { label: string }) => `Pause video: ${p.label}`,
  },

  footer: {
    hours: "Opening hours",
    talk: "Talk to us",
    whatsapp: "WhatsApp the studio",
    noWhatsapp: "Visit the studio or book online any time.",
    instagram: "Follow us on Instagram",
    tiktok: "Watch us on TikTok",
  },

  offline: "Live availability can't be loaded right now. Refresh in a moment, or message the studio on WhatsApp.",
};

export default home;
