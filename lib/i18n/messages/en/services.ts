/** Treatments page and the service menu. */
const services = {
  title: "Treatments",
  intro: "Choose a treatment to see open times. Prices are per visit and include the sterile reset of your room.",
  menu: {
    empty: "The treatment menu is being prepared. Check back soon or message the studio.",
    tabsAria: "Treatment type",
    sterileIncluded: ", sterile reset included",
    deposit: (p: { pct: number }) => `, ${p.pct}% deposit to book`,
    book: "Book",
    linkUnavailable: "That treatment can't be booked online right now. Pick another below or message the studio.",
    dismiss: "Close",
  },
};

export default services;
