const auth = {
  form: {
    signIn: "Sign in",
    createAccount: "Create account",
    fullName: "Full name",
    phone: "Phone",
    dob: "Date of birth",
    dobHint: "Some treatments (piercing, semi-permanent brows) have a minimum age.",
    email: "Email",
    password: "Password",
    passwordHint: "At least 8 characters.",
    oneMoment: "One moment…",
    badCredentialsStaff: "That email and password don't match. Try again, or ask the studio admin to reset your password.",
    badCredentials: "That email and password don't match. Try again or create an account.",
  },
  google: {
    continue: "Continue with Google",
    or: "or",
    starting: "Opening Google…",
    finishing: "Signing you in…",
    failedTitle: "We couldn't sign you in with Google",
    failedBody: "The sign-in link expired or was opened in another browser. Please try again.",
    tryAgain: "Try again",
    phoneTitle: "One last thing",
    phoneBody: "Add your phone number so we can confirm your appointments and send pickup details.",
    phoneLabel: "Phone",
    savePhone: "Save and continue",
    welcome: (p: { name: string }) => `Welcome, ${p.name}`,
  },
  login: {
    title: "Welcome to New Look Spa",
    intro: "Sign in or create your account to book treatments, follow your orders and keep your certificates.",
  },
};

export default auth;
