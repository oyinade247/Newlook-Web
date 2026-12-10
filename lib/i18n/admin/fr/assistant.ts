import type en from "../en/assistant";

const assistant: typeof en = {
  title: "Assistant IA",
  descriptionOff:
    "Demandez des modifications avec vos propres mots. L'assistant propose chaque changement, et rien ne se passe tant que vous ne l'avez pas validé.",
  description:
    "Demandez des modifications avec vos propres mots. L'assistant présente chaque proposition sous forme de carte, et rien ne change tant que vous n'appuyez pas sur Appliquer.",
  suggestions: [
    "Créez une remise Tabaski de 15 % sur les ongles la semaine prochaine",
    "Réécrivez le titre de la page d'accueil",
    "Quels soins n'ont aucune esthéticienne avec la bonne compétence ?",
    "Fermez le studio le 25 décembre",
  ],
  cutShort: "\n\n(La réponse a été coupée. Demandez-moi de continuer.)",
  doneFallback: "C'est fait.",
  proposalExpired: "Cette proposition a expiré ou a déjà été utilisée. Redemandez si vous la voulez toujours.",
  offTitle: "L'assistant est désactivé",
  offNeedsKey:
    "Il faut d'abord une clé API Anthropic sur le serveur. Une fois ajoutée, activez-le dans les Réglages du studio, rubrique Alertes et IA.",
  offBody:
    "Un administrateur du studio peut l'activer dans les réglages du studio, rubrique Alertes et IA. Vous pourrez demander des remises, de nouveaux textes pour la page d'accueil, et plus encore.",
  goToSettings: "Ouvrir Alertes et IA",
  startOver: "Recommencer",
  welcomeTitle: "Que puis-je faire pour vous aujourd'hui ?",
  welcomeBody: "Je peux préparer des remises festives, réécrire les textes du site et vérifier la configuration du studio. Essayez par exemple :",
  inputLabel: "Écrire à l'assistant",
  placeholder: "Une remise, un nouveau texte, une fermeture…",
  charsLeft: (p) => `${p.n} ${p.n < 2 ? "caractère restant" : "caractères restants"}`,
  enterHint: "Entrée pour envoyer, Maj+Entrée pour aller à la ligne",
  thinkingBtn: "Réflexion…",
  send: "Envoyer",
  thinking: "Je réfléchis…",
  stillWorking: (p) => `Toujours en cours (${p.s} s). Une réponse peut prendre jusqu'à une demi-minute.`,
  proposal: {
    applied: "Appliqué",
    dismissed: "Écarté",
    notApplied: "Non appliqué",
    suggested: "Proposition",
    live: "C'est fait. Le changement est en ligne.",
    applying: "Application…",
    apply: "Appliquer",
    dismissing: "Suppression…",
    dismiss: "Écarter",
  },
};

export default assistant;
