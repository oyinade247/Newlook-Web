const whatsapp = {
  trigger: "Chat with the studio on WhatsApp",
  greeting: (p: { name: string | null }) => (p.name ? `Hello ${p.name}, how can we help?` : "Hello, how can we help?"),
  answers: "The studio team answers on WhatsApp, usually within the hour.",
  close: "Close the WhatsApp assistant",
  context: {
    product: (p: { product: string }) => `We'll mention ${p.product} so the team knows what you're looking at.`,
    academy: "We'll mention the academy so the right person answers.",
    other: "Pick a topic and we'll start the message for you.",
  },
  topicsLabel: "Topics",
  topics: {
    booking: { label: "Book or change an appointment", hint: "New visit, new time or a cancellation" },
    order: { label: "A shop order", hint: "Stock, collection or something you bought" },
    academy: { label: "Academy classes and payment plans", hint: "Dates, starter kits and paying in two parts" },
    prices: { label: "Prices", hint: "What a treatment or product costs" },
  },
  opensNewTab: (p: { label: string }) => `${p.label}: opens WhatsApp in a new tab`,
  other: { label: "Something else", hint: "Write your own question" },
  yourQuestion: "Your question",
  placeholder: "For example: can I bring my daughter to my lash appointment?",
  backToTopics: "Back to topics",
  send: "Send on WhatsApp",

  /** The prefilled WhatsApp message, as whole sentences joined with a space. */
  msg: {
    hello: (p: { name: string | null }) => (p.name ? `Hello New Look Spa, this is ${p.name}.` : "Hello New Look Spa."),
    booking: "I'd like to book or change an appointment.",
    wasLookingAt: (p: { product: string }) => `I was looking at ${p.product}.`,
    wasOnAcademy: "I was on the academy page.",
    orderProduct: (p: { product: string }) => `I have a question about ordering ${p.product}.`,
    order: "I have a question about a shop order.",
    orderStarterKit: "It's for an academy starter kit.",
    academy: "I'd like to know more about the New Look Academy classes and the payment plans.",
    alsoLookingAt: (p: { product: string }) => `I was also looking at ${p.product}.`,
    priceProduct: (p: { product: string }) => `Could you tell me the price of ${p.product}?`,
    priceAcademy: "Could you tell me the prices for the New Look Academy classes?",
    prices: "Could you send me your prices?",
    lookingAtProduct: (p: { product: string }) => `I'm looking at ${p.product}.`,
    lookingAtAcademy: "I'm looking at the New Look Academy.",
    question: "I have a question.",
  },
};

export default whatsapp;
