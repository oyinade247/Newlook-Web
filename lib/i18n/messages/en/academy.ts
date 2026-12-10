const academy = {
  page: {
    metaTitle: "Academy",
    title: "Academy",
    intro:
      "Learn lashes, nails and piercing from working artists. Every class includes a professional starter kit, and you leave with a New Look certificate.",
  },
  cohorts: {
    empty: "No classes are open for enrolment right now. New dates are announced on Instagram.",
    classFull: "Class full",
    seatsLeft: (p: { n: number }) => `${p.n} seat${p.n === 1 ? "" : "s"} left`,
    seatsOpen: (p: { n: number; capacity: number }) => `${p.n} of ${p.capacity} seats open`,
    kitsError: "Couldn't load the starter kits for this class.",
    oneToOne: "one-to-one",
    smallGroup: "small group",
    disciplineFormat: (p: { discipline: string; format: string }) => `${p.discipline}, ${p.format}`,
    starts: (p: { date: string }) => `Starts ${p.date}`,
    seatsTaken: "Seats taken",
    hideOptions: "Hide options",
    from: (p: { amount: string }) => `From ${p.amount}`,
    loadingKits: "Loading starter kits…",
    yourKit: "Your starter kit",
    howToPay: "How you'd like to pay",
    depositToday: (p: { amount: string }) => `Deposit ${p.amount} today`,
    depositHint: "Balance due before the first day",
    fullToday: (p: { amount: string }) => `Pay ${p.amount} today`,
    fullHint: "Nothing left to pay later",
    reserve: "Reserve my seat",
  },
};

export default academy;
