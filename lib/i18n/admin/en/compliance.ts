/** Admin Consent and ID page. */
const compliance = {
  title: "Consent and ID",
  description:
    "Check photo IDs and review consent forms that need a practitioner. Customers can't be checked in for these treatments until both are cleared.",
  refresh: "Refresh",
  treatment: "Treatment",
  customer: "Customer",
  tabs: {
    ids: "Photo IDs to check",
    forms: "Consent forms to review",
    recent: "Recently checked",
  },
  columns: {
    customer: "Customer",
    document: "Document",
    dob: "Date of birth",
    sent: "Sent",
    flags: "Answers to look at",
    appointment: "Appointment",
    signed: "Signed",
    check: "Check",
    outcome: "Outcome",
    when: "When",
  },
  checkId: "Check ID",
  seeForm: "See the form",
  notOnSheet: "Not on the day sheet",
  kindId: "Photo ID",
  kindForm: "Consent form",
  checked: "Checked",
  empty: {
    idsTitle: "No photo IDs waiting",
    idsBody: "New IDs appear here as soon as a customer sends one. Look at the consent forms next.",
    idsAction: "Review consent forms",
    formsTitle: "No consent forms to review",
    formsBody: "Forms with a flagged health answer land here for a practitioner. Everything else clears automatically.",
    formsAction: "See recent checks",
    recentTitle: "Nothing checked yet",
    recentBody: "Verified IDs and reviewed forms show up here.",
    recentAction: "Check photo IDs",
  },
};

export default compliance;
