import type en from "../en/auth";

const auth: typeof en = {
  form: {
    signIn: "Connexion",
    createAccount: "Créer un compte",
    fullName: "Nom complet",
    phone: "Téléphone",
    dob: "Date de naissance",
    dobHint: "Certains soins (piercing, sourcils semi-permanents) ont un âge minimum.",
    email: "E-mail",
    password: "Mot de passe",
    passwordHint: "8 caractères minimum.",
    oneMoment: "Un instant…",
    badCredentialsStaff:
      "L’e-mail et le mot de passe ne correspondent pas. Réessayez ou demandez à l’administrateur du studio de réinitialiser votre mot de passe.",
    badCredentials: "L’e-mail et le mot de passe ne correspondent pas. Réessayez ou créez un compte.",
  },
  google: {
    continue: "Continuer avec Google",
    or: "ou",
    starting: "Ouverture de Google…",
    finishing: "Connexion en cours…",
    failedTitle: "Connexion avec Google impossible",
    failedBody: "Le lien de connexion a expiré ou a été ouvert dans un autre navigateur. Veuillez réessayer.",
    tryAgain: "Réessayer",
    phoneTitle: "Une dernière chose",
    phoneBody: "Ajoutez votre numéro de téléphone pour que nous puissions confirmer vos rendez-vous et vous envoyer les détails de retrait.",
    phoneLabel: "Téléphone",
    savePhone: "Enregistrer et continuer",
    welcome: (p) => `Bienvenue, ${p.name}`,
  },
  login: {
    title: "Bienvenue chez New Look Spa",
    intro: "Connectez-vous ou créez votre compte pour réserver vos soins, suivre vos commandes et retrouver vos certificats.",
  },
};

export default auth;
