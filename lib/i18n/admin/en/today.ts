/** Admin Today page (the day sheet). */
const today = {
  title: "Today",
  description: "The day's appointments. Check customers in, start and finish treatments, and see who still needs to sign.",
  bookForCustomer: "Book for a customer",
  previousDayAria: "Previous day",
  previous: "Previous",
  next: "Next",
  /** Hidden on phones after "Previous" / "Next" (leading space included). */
  daySuffix: " day",
  day: "Day",
  nextDay: "Next day",
  backToToday: "Back to today",
  nextDayAria: "Next day",
  specialist: "Specialist",
  wholeTeam: "Whole team",
  todayHeading: (p: { day: string }) => `Today, ${p.day}`,
  refresh: "Refresh",
  bookingFallback: (p: { ref: string }) => `Booking ${p.ref}`,
  package: "Package",
  treatment: "Treatment",
  teamMember: "Team member",
  summary: {
    booked: "Booked",
    checkedIn: "Checked in",
    completed: "Completed",
    noShows: "No-shows",
  },
  columns: {
    time: "Time",
    customer: "Customer",
    treatment: "Treatment",
    status: "Status",
    price: "Price",
    next: "Next step",
  },
  to: (p: { end: string }) => ` to ${p.end}`,
  with: (p: { name: string }) => `with ${p.name}`,
  problem: (p: { who: string; message: string }) => `${p.who}: ${p.message}`,
  empty: {
    staffTitle: "Nothing booked with this specialist",
    dayTitle: "No appointments on this day",
    staffBody: "Switch to the whole team, or look at another day.",
    dayBody: "Look at the next day, or book a walk-in from the customer site.",
  },
};

export default today;
