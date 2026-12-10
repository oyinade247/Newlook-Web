/** Console AI assistant page. Replies and proposal text come from the API and are shown as sent. */
const assistant = {
  title: "AI assistant",
  descriptionOff: "Ask for changes in plain words. The assistant suggests each one, and nothing happens until you approve it.",
  description: "Ask for changes in plain words. The assistant suggests each one as a card, and nothing changes until you tap Apply.",
  suggestions: [
    "Create a 15% Tabaski discount on nails next week",
    "Rewrite the homepage headline",
    "Which treatments have no artist with the right skill?",
    "Close the studio on 25 December",
  ],
  cutShort: "\n\n(The reply was cut short. Ask me to carry on.)",
  doneFallback: "Done.",
  proposalExpired: "This suggestion has expired or was already used. Ask again if you still want it.",
  offTitle: "The assistant is switched off",
  offNeedsKey:
    "It needs an Anthropic API key on the server before it can be switched on. Once that's added, turn it on in Studio settings under Alerts & assistant.",
  offBody: "A studio admin can switch it on in Studio settings under Alerts & assistant. You'll be able to ask for discounts, new homepage wording and more.",
  goToSettings: "Go to Alerts & assistant",
  startOver: "Start over",
  welcomeTitle: "What can I help with today?",
  welcomeBody: "I can plan festival discounts, rewrite website text, and check how the studio is set up. Try one of these:",
  inputLabel: "Message the assistant",
  placeholder: "Ask for a discount, new wording, a closure…",
  charsLeft: (p: { n: number }) => `${p.n} characters left`,
  enterHint: "Enter to send, Shift+Enter for a new line",
  thinkingBtn: "Thinking…",
  send: "Send",
  thinking: "Thinking it through…",
  stillWorking: (p: { s: number }) => `Still working on it (${p.s}s). Replies can take up to half a minute.`,
  proposal: {
    applied: "Applied",
    dismissed: "Dismissed",
    notApplied: "Not applied",
    suggested: "Suggested change",
    live: "Done. The change is live.",
    applying: "Applying…",
    apply: "Apply",
    dismissing: "Dismissing…",
    dismiss: "Dismiss",
  },
};

export default assistant;
