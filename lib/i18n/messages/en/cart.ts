/** Basket pill and drawer. */
const cart = {
  yourBag: "Your bag",
  openAria: (p: { n: number }) => `Open your bag, ${p.n} item${p.n === 1 ? "" : "s"}`,
  empty: "Nothing here yet. Choose a treatment, a product or an academy seat to start.",
  collected: (p: { variant: string }) => `${p.variant}, collected at the studio`,
  oneFewer: (p: { name: string }) => `One fewer ${p.name}`,
  oneMore: (p: { name: string }) => `One more ${p.name}`,
  starts: (p: { date: string }) => `Starts ${p.date}`,
  planSplit: "deposit now and the balance before day one",
  planFull: "paid in full",
  dueToday: "Due today",
  checkout: "Checkout",
  noAccountShop: "No account needed for shop orders.",
  accountNeeded: "Bookings and academy places need an account.",
  visit: {
    changeTime: "Change time",
    title: (p: { n: number }) => `Your visit, ${p.n} treatments`,
    withYouThen: (p: { duration: string; buffer: number }) => `${p.duration} with you, then ${p.buffer} min sterile reset`,
    doneBy: "Done by",
    inAll: (p: { duration: string }) => `, ${p.duration} in all`,
    namePrefix: (p: { name: string }) => `${p.name}: `,
    payDeposit: "Pay deposit now, rest at the studio",
  },
};

export default cart;
