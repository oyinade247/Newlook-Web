import type en from "../en/errors";
import { pick } from "../en/errors";

const errors: typeof en = {
  generic: "Un problème est survenu. Veuillez réessayer.",
  codes: {
    // réseau / général
    NETWORK_UNREACHABLE: "Impossible de joindre le serveur du studio. Vérifiez votre connexion et réessayez.",
    UPLOAD_FAILED: "L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez.",
    HTTP_ERROR: "Un problème est survenu. Veuillez réessayer.",
    INTERNAL_SERVER_ERROR: "Un problème est survenu de notre côté. Réessayez dans un instant.",
    DATABASE_CAPACITY_EXHAUSTED: "Le système du studio est très sollicité en ce moment. Réessayez dans un instant.",
    VALIDATION_ERROR: "Certaines informations ne sont pas valides. Vérifiez le formulaire et réessayez.",
    UNAUTHENTICATED: "Votre session a expiré. Reconnectez-vous pour continuer.",
    INSUFFICIENT_PERMISSIONS: "Votre compte n'a pas l'autorisation de faire cette action.",
    FORBIDDEN: "Votre compte n'a pas l'autorisation de faire cette action.",
    CONFLICT: "L'opération n'a pas abouti car quelque chose a changé. Veuillez réessayer.",
    VERSION_CONFLICT: "Quelqu'un vient de modifier cet élément. Rechargez la page et réessayez.",
    STALE_APPOINTMENT_VERSION: "Ce rendez-vous vient d'être modifié par quelqu'un d'autre. Rechargez la page et réessayez.",
    STALE_TEMPLATE_VERSION: "Ce modèle a été modifié ailleurs. Rechargez la page et réessayez.",
    IDEMPOTENCY_KEY_REQUIRED: "Un problème est survenu. Veuillez réessayer.",
    PAYMENT_GATEWAY_UNAVAILABLE: "Le service de paiement ne répond pas pour le moment. Rien n'a été débité. Réessayez dans un instant.",

    // réservation : horaires
    SLOT_ALREADY_BOOKED: "Désolés, ce créneau vient d'être réservé. Veuillez choisir un autre horaire.",
    SLOT_UNAVAILABLE: "Ce créneau n'est plus disponible. Veuillez choisir un autre horaire.",
    SLOT_TEMPORARILY_LOCKED: "Quelqu'un est en train de réserver ce créneau. Choisissez un autre horaire ou réessayez dans quelques minutes.",
    SLOT_BLOCKED_BY_OVERRIDE: "L'esthéticienne n'est pas disponible à cette heure-là. Veuillez choisir un autre horaire.",
    STUDIO_CLOSED: "Le studio est fermé à cette heure-là. Choisissez un horaire pendant les heures d'ouverture.",
    SLOT_IN_PAST: "Cet horaire est déjà passé. Choisissez un horaire plus tard.",
    TOO_EARLY_TO_START: "Ce soin commence plus tard. Vous pourrez le démarrer à partir d'une heure avant son horaire.",
    BUSINESS_LINE_OFF: "Ces soins ne sont pas proposés en ligne pour le moment. Choisissez un autre soin ou écrivez au studio.",
    BUSINESS_LINE_IN_USE: "Cette activité contient encore des soins : elle ne peut pas être supprimée. Désactivez-la plutôt pour la masquer aux clientes.",
    BUSINESS_LINE_EXISTS: "Une activité avec ce code existe déjà. Choisissez un autre code.",
    TOO_EARLY_TO_COMPLETE: "Ce soin n'a pas encore commencé : il ne peut pas être marqué comme terminé.",
    RESCHEDULE_TOO_LATE: (d: string) => {
      const g = pick(d, /up to (\d+) hours?/);
      return g
        ? `Un rendez-vous peut être déplacé en ligne jusqu'à ${g[0]} heures avant le début. Écrivez au studio pour le modifier.`
        : "Il est trop tard pour déplacer ce rendez-vous en ligne. Écrivez au studio pour le modifier.";
    },
    RESOURCE_UNAVAILABLE: "Toutes les cabines sont occupées à cette heure-là. Veuillez choisir un autre horaire.",
    CUSTOMER_SLOT_OVERLAP: "Vous avez déjà un rendez-vous à cette heure-là. Choisissez un autre horaire.",
    STAFF_NOT_QUALIFIED: "Cette esthéticienne ne propose pas ce soin. Choisissez-en une autre ou laissez-nous choisir.",
    UNPAID_NOSHOW_PENALTY_BLOCK: "Des frais de rendez-vous manqué restent à régler sur ce compte. Merci de les régler avant de réserver à nouveau.",
    INVALID_APPOINTMENT_STATE: "Ce rendez-vous ne peut pas être modifié dans son état actuel. Rechargez pour voir la dernière version.",
    APPOINTMENT_NOT_FOUND: "Nous n'avons pas trouvé ce rendez-vous.",
    SERVICE_NOT_FOUND: "Cette prestation n'est plus disponible.",
    CLIENT_UNDER_MINIMUM_AGE: "Ce soin a un âge minimum, et la personne est trop jeune pour en bénéficier.",
    ADULT_18_PLUS_REQUIRED: "Ce soin est réservé aux personnes de 18 ans et plus.",
    PRECHECKOUT_SAFETY_UNCONFIRMED: "Merci de confirmer les questions de sécurité avant de réserver ce soin.",
    INFILL_TOO_SOON: "C'est un peu tôt pour un remplissage. Choisissez une pose complète ou une date plus tardive.",
    INFILL_WINDOW_EXCEEDED: "Votre dernière pose date de trop longtemps pour un remplissage. Choisissez plutôt une pose complète.",
    INFILL_NO_PRIOR_FULL_SET: "Un remplissage nécessite d'abord une pose complète au studio. Choisissez plutôt une pose complète.",
    MAX_CONSECUTIVE_INFILLS_REACHED: "Vous avez atteint le nombre maximum de remplissages d'affilée. Il est temps de refaire une pose complète.",
    ADDON_NOT_FOUND: "L'un des suppléments n'est plus disponible. Retirez-le et réessayez.",
    INCOMPATIBLE_ADDON: "L'un des suppléments ne peut pas être ajouté à ce soin.",
    ADDON_MAX_QUANTITY_EXCEEDED: "Cette quantité dépasse le maximum pour ce supplément.",

    // options et visites (les noms viennent du catalogue du studio)
    OPTION_GROUP_REQUIRED: (d: string) => {
      const g = pick(d, /^Choose an? (.+?) to continue\.?$/);
      return g ? `Veuillez choisir une option pour « ${g[0]} » avant de continuer.` : "Veuillez faire un choix pour chaque option obligatoire.";
    },
    OPTION_GROUP_SINGLE_CHOICE: (d: string) => {
      const g = pick(d, /^Choose only one (.+?)\.?$/);
      return g ? `Choisissez une seule option pour « ${g[0]} ».` : "Choisissez une seule option.";
    },
    OPTION_CHOICES_CONFLICT: (d: string) => {
      const g = pick(d, /^(.+?) can't be combined with (.+?)\.?$/);
      return g ? `${g[0]} ne peut pas être combiné avec ${g[1]}.` : "Deux de vos choix ne peuvent pas être combinés.";
    },
    OPTION_CHOICE_REQUIRES: (d: string) => {
      const g = pick(d, /^(.+?) needs (.+?)\.?$/);
      return g ? `${g[0]} nécessite : ${g[1]}.` : "L'un de vos choix en nécessite un autre.";
    },
    OPTION_RULE_INVALID: "Un choix ne peut pas se nécessiter ou s'exclure lui-même.",
    VISIT_TREATMENTS_CONFLICT: (d: string) => {
      const g = pick(d, /^(.+?) can't be booked in the same visit as (.+?)\.?$/);
      return g ? `${g[0]} ne peut pas être réservé lors de la même visite que ${g[1]}.` : "Deux de ces soins ne peuvent pas être réservés lors de la même visite.";
    },
    VISIT_TREATMENT_REQUIRES: (d: string) => {
      const g = pick(d, /^(.+?) needs (.+?) in the same visit\.?$/);
      return g
        ? `${g[0]} nécessite ${g[1].replace(/ or /g, " ou ")} lors de la même visite.`
        : "L'un de ces soins doit être réservé avec un autre lors de la même visite.";
    },
    VISIT_DUPLICATE_TREATMENT: "Le même soin figure deux fois dans cette visite.",
    VISIT_TOO_MANY_TREATMENTS: (d: string) => {
      const g = pick(d, /up to (\d+) treatments/);
      return g ? `Réservez jusqu'à ${g[0]} soins par visite.` : "Trop de soins pour une seule visite.";
    },
    VISIT_RULE_INVALID: "Un soin ne peut pas se nécessiter ou s'exclure lui-même.",

    // conformité
    ID_VERIFICATION_REQUIRED: "Ce soin nécessite une pièce d'identité vérifiée. Envoyez la vôtre depuis votre rendez-vous.",
    ID_NOT_VERIFIED: "Votre pièce d'identité n'a pas encore été vérifiée par le studio.",
    ID_DOCUMENT_EXPIRED: "Cette pièce d'identité expire avant la date du rendez-vous. Merci d'utiliser une pièce valide.",
    INVALID_EXTRACTED_DOB: "Vérifiez la date de naissance : elle ne peut pas être dans le futur.",
    INVALID_DOCUMENT_TYPE_FOR_ROLE: "Merci d'utiliser une pièce d'identité officielle avec photo (CNI, passeport ou permis de conduire).",
    COMPLIANCE_GATE_UNSATISFIED: "Le formulaire de consentement et la pièce d'identité doivent être validés avant l'accueil.",
    WAIVER_ALREADY_SUBMITTED: "Ce formulaire de consentement a déjà été envoyé pour ce rendez-vous.",
    WAIVER_REQUIRED_ANSWER_MISSING: "Merci de répondre à toutes les questions obligatoires.",
    WAIVER_TEMPLATE_NOT_FOUND: "Ce formulaire de consentement n'est pas disponible pour le moment. Merci de contacter le studio.",
    APPOINTMENT_NOT_ELIGIBLE_FOR_WAIVER: "Ce rendez-vous ne peut pas recevoir de formulaire de consentement dans son état actuel.",
    MINOR_GUARDIAN_CONSENT_REQUIRED: "Pour les moins de 18 ans, un parent ou tuteur doit signer, avec des pièces d'identité vérifiées.",
    UNSUPPORTED_IMAGE_FORMAT: "Envoyez une photo au format JPEG ou PNG.",
    UPLOAD_URL_EXPIRED: "Le lien d'envoi a expiré. Veuillez réessayer.",
    FILE_CHECKSUM_MISMATCH: "Le fichier ne s'est pas envoyé correctement. Veuillez réessayer.",

    // comptes et connexion
    INVALID_CREDENTIALS: "L'e-mail et le mot de passe ne correspondent pas. Vérifiez-les et réessayez.",
    ACCOUNT_INACTIVE: "Ce compte a été désactivé. Merci de contacter le studio.",
    EMAIL_ALREADY_EXISTS: "Cet e-mail a déjà un compte. Connectez-vous plutôt.",
    PHONE_ALREADY_EXISTS: "Ce numéro de téléphone a déjà un compte. Connectez-vous ou utilisez un autre numéro.",
    INVALID_EMAIL: "Saisissez une adresse e-mail valide.",
    INVALID_PHONE_E164: "Saisissez le numéro avec l'indicatif du pays, par exemple +225 07 01 23 45 67.",
    PASSWORD_UNCHANGED: "Le nouveau mot de passe doit être différent de l'actuel.",
    PASSWORD_NOT_SET: "Ce compte se connecte avec Google et n'a pas de mot de passe à modifier.",
    ACCOUNT_EXISTS_SIGN_IN: "Cet e-mail a déjà un compte. Connectez-vous pour payer : la commande sera enregistrée dans votre compte.",
    PHONE_BELONGS_TO_ACCOUNT: "Ce numéro de téléphone appartient à un compte. Connectez-vous pour payer, ou utilisez un autre numéro.",
    GOOGLE_ACCOUNT_CONFLICT: "Ce compte Google est lié à un autre compte New Look.",
    GOOGLE_EMAIL_NOT_VERIFIED: "L'adresse e-mail de votre compte Google n'est pas encore vérifiée.",
    GOOGLE_AUTH_CUSTOMERS_ONLY: "Les membres de l'équipe se connectent avec leur e-mail et leur mot de passe.",
    GOOGLE_OAUTH_UNAVAILABLE: "La connexion Google n'est pas disponible pour le moment. Utilisez votre e-mail et votre mot de passe.",
    INVALID_GOOGLE_TOKEN: "La connexion Google n'a pas abouti. Veuillez réessayer.",

    // paiement, boutique et commandes
    GUEST_CHECKOUT_RATE_LIMITED: "Trop de commandes depuis cette connexion. Patientez quelques minutes ou connectez-vous pour continuer.",
    GUEST_CHECKOUT_RETRY: "Veuillez réessayer.",
    EMPTY_CHECKOUT_CART: "Votre panier est vide.",
    INSUFFICIENT_STOCK: "Désolés, nous n'avons pas assez de stock pour cet article. Réduisez la quantité ou choisissez un autre article.",
    STOCK_HOLD_EXPIRED: "Désolés, cet article a été épuisé pendant votre paiement. Votre panier a été conservé : vérifiez-le à nouveau.",
    SKU_NOT_STOCKED_IN_POOL: "Cet article n'est pas en stock au studio pour le moment.",
    VARIANT_NOT_AVAILABLE: "Cet article n'est plus disponible.",
    VARIANT_INACTIVE: "L'un des articles n'est plus disponible.",
    VARIANT_NOT_FOUND: "L'un des articles n'est plus disponible.",
    PRODUCT_NOT_FOUND: "Ce produit n'est plus disponible.",
    ORDER_LINK_INVALID: "Ce lien de commande n'est pas valide. Vérifiez le lien reçu par e-mail ou contactez le studio.",
    ORDER_NOT_FOUND: "Nous n'avons pas trouvé cette commande.",
    CHECKOUT_SESSION_NOT_FOUND: "Nous n'avons pas trouvé ce paiement. Si un montant a été débité, merci de contacter le studio.",
    CHECKOUT_VERTICAL_UNAVAILABLE: "Ce type de paiement n'est pas disponible pour le moment.",
    INVALID_CURRENCY: "Les paiements se font uniquement en FCFA.",
    SHIPPING_ADDRESS_REQUIRED: "Ajoutez une adresse de livraison pour continuer.",
    PICKUP_APPOINTMENT_REQUIRED: "Choisissez le rendez-vous lors duquel vous récupérerez votre commande.",
    INVALID_PICKUP_APPOINTMENT: "Le retrait lors d'un rendez-vous nécessite un rendez-vous à venir.",
    ORDER_NOT_PAYABLE: "Cette commande ne peut pas être payée dans son état actuel.",
    ORDER_NOT_READYABLE: "Seules les commandes payées en retrait au studio, en préparation, peuvent être marquées prêtes.",
    ORDER_NOT_SHIPPABLE: "Seules les commandes payées en livraison, en préparation, peuvent être expédiées.",
    ORDER_NOT_FULFILLABLE: "Cette commande ne peut pas être remise dans son état actuel.",
    ORDER_NOT_RELEASABLE: "Cette commande ne peut pas être libérée dans son état actuel.",
    ORDER_NOT_RECOVERABLE: "Cette commande ne peut pas être récupérée dans son état actuel.",
    ORDER_NOT_ELIGIBLE_FOR_DELIVERY_CONVERSION: "Seules les commandes payées à retirer lors d'un rendez-vous, en attente de retrait, peuvent passer en livraison.",
    RETAIL_ORDER_ALREADY_EXISTS: "Ce paiement a déjà une commande boutique.",

    // facturation
    INVOICE_ALREADY_PAID: "Cette facture est déjà réglée.",
    INVOICE_NOT_FOUND: "Nous n'avons pas trouvé cette facture.",
    INVALID_INVOICE_STATE: "Cette facture ne peut pas recevoir de paiement dans son état actuel.",
    INVOICE_IS_ONLINE_CHECKOUT:
      "Ce rendez-vous attend encore le paiement en ligne du client. S’il vous a payé sur place, laissez le paiement en ligne expirer et réservez-le à nouveau avec « Payé à la caisse ».",
    PAYMENT_AMOUNT_INVALID: (d: string) => {
      const g = pick(d, /between ([\d\s.,]+) and ([\d\s.,]+) FCFA/);
      return g ? `Saisissez un montant entre ${g[0].trim()} et ${g[1].trim()} FCFA (le reste dû).` : "Saisissez un montant valide (au plus le reste dû).";
    },
    NO_BALANCE_DUE: "Il ne reste rien à payer.",
    REFUND_TRANSACTION_MISSING: "Aucun paiement trouvé pour ce remboursement. Une vérification manuelle est nécessaire.",

    // séparation élèves / clientes (ADR-16 #34) et candidatures (#35)
    STUDENT_BOOKING_NOT_ALLOWED: "Les comptes élèves réservent des formations, pas des soins. Pour un soin, écrivez-nous sur WhatsApp.",
    STUDENT_SHOP_ACADEMY_ONLY: "Les comptes élèves ne peuvent acheter que les fournitures de l’académie. Retirez les autres produits de votre panier pour continuer.",
    ACADEMY_SUPPLY_STUDENTS_ONLY: "Les fournitures de l’académie sont réservées aux élèves inscrites. Retirez-les de votre panier pour continuer.",
    ENROLMENT_NEEDS_APPROVAL: "Cette session nécessite d’abord l’accord du studio. Candidatez depuis la page de la session et nous vous répondrons.",
    APPROVAL_NOT_REQUIRED: "Cette session ne nécessite pas de candidature : vous pouvez réserver votre place directement.",
    APPLICATION_ALREADY_EXISTS: "Vous avez déjà candidaté pour cette session. Nous vous répondrons bientôt.",
    APPLICATION_ALREADY_DECIDED: "Une décision a déjà été prise pour cette candidature.",
    APPLICATION_NOT_FOUND: "Nous n’avons pas trouvé cette candidature.",

    // académie
    COHORT_FULL: "Cette session est complète. Choisissez une autre date ou contactez-nous pour la liste d'attente.",
    COHORT_NOT_OPEN_FOR_ENROLLMENT: "Les inscriptions ne sont pas ouvertes pour cette session.",
    COHORT_NOT_FOUND: "Nous n'avons pas trouvé cette session.",
    STUDENT_ALREADY_HAS_ACTIVE_HOLD_OR_ENROLLMENT: "Vous avez déjà une place (ou une place réservée) dans cette session.",
    ENROLLMENT_ALREADY_PAID: "Cette inscription est déjà entièrement réglée.",
    ENROLLMENT_NOT_FOUND: "Nous n'avons pas trouvé cette inscription.",
    ENROLLMENT_BALANCE_UNPAID: "Il reste un solde à régler pour cette inscription.",
    KIT_TIER_NOT_FOUND: "Ce kit de démarrage n'est plus disponible.",
    KIT_TIER_PROGRAM_MISMATCH: "Ce kit de démarrage ne correspond pas à cette formation.",
    COHORT_CAPACITY_BELOW_TAKEN: "La session compte déjà plus de places prises. Choisissez un nombre plus élevé.",
    COHORT_CAPACITY_LOCKED: "Le nombre de places de cette session ne peut plus changer.",
    COHORT_CODE_EXISTS: "Une session avec ce code existe déjà.",
    PROGRAM_CODE_EXISTS: "Une formation avec ce code existe déjà.",
    KIT_TIER_CODE_EXISTS: "Un kit avec ce code existe déjà pour cette formation.",
    INVALID_COHORT_STATE: "La session ne peut pas passer à ce statut depuis son statut actuel.",
    INVALID_ENROLLMENT_STATE: "Cette inscription ne permet pas cette action dans son état actuel.",
    STUDENT_EMAIL_NOT_FOUND: "Aucun compte élève n'utilise cet e-mail.",
    CERTIFICATE_NOT_FOUND: "Aucun certificat n'a encore été délivré.",
    TEMPLATE_CODE_EXISTS: "Un modèle de certificat avec ce code existe déjà.",
    TEMPLATE_IS_DEFAULT: "Le modèle par défaut ne peut pas être archivé. Définissez d'abord un autre modèle par défaut.",
    TEMPLATE_ARCHIVED: "Ce modèle est archivé.",
    INVALID_TEMPLATE_CODE: "Le code doit contenir de 2 à 48 majuscules, chiffres, « _ » ou « - ».",

    // catalogue et produits (console)
    CATALOG_ITEM_IN_USE:
      "Cet élément a déjà été réservé, il ne peut donc pas être supprimé : les anciens rendez-vous en ont besoin. Masquez-le plutôt et les clients ne le verront plus.",
    PRODUCT_HAS_ORDERS:
      "Ce produit a déjà été commandé, il ne peut donc pas être supprimé : les anciennes commandes et les reçus en ont besoin. Masquez-le plutôt et il disparaîtra de la boutique.",
    PRODUCT_HAS_STOCK: "Ce produit a encore du stock. Sortez d'abord le stock (ajustez-le à 0), ou masquez-le plutôt.",
    PRODUCT_IN_STARTER_KIT: "Ce produit fait partie d'un kit de démarrage. Retirez-le d'abord du kit, ou masquez-le plutôt.",
    PRODUCT_SLUG_ALREADY_EXISTS: "Un produit avec cette adresse web existe déjà.",
    SKU_ALREADY_EXISTS: "Une variante avec cette référence (SKU) existe déjà.",
    PRODUCT_TOO_MANY_IMAGES: "Ce produit a déjà le nombre maximum de photos.",
    PRODUCT_IMAGE_INVALID: "Chaque photo doit avoir une adresse web issue de l'envoi de photo.",
    PRODUCT_IMAGE_TYPE: "Envoyez une photo au format JPEG, PNG, WebP ou AVIF.",
    ADDON_IMAGE_INVALID: "Utilisez l'adresse de la photo issue de l'envoi.",
    ADDON_IMAGE_TYPE: "Envoyez une photo au format JPEG, PNG, WebP ou AVIF.",
    DUPLICATE_ADDON_CODE: "Un supplément avec ce code existe déjà.",
    DUPLICATE_OPTION_GROUP_CODE: "Un groupe d'options avec ce code existe déjà.",
    DUPLICATE_PACKAGE_CODE: "Un forfait avec ce code existe déjà.",
    DUPLICATE_RESOURCE_CODE: "Une cabine avec ce code existe déjà.",
    DUPLICATE_SKU_CODE: "Une prestation avec ce code existe déjà.",
    UNSUPPORTED_FILE: "Ce fichier n'est pas une image. Choisissez un JPEG, PNG, WebP ou SVG.",
    STORAGE_NOT_CONFIGURED: "L'envoi de photos n'est pas encore configuré sur le serveur.",
    STORAGE_UNAVAILABLE: "Le stockage des photos ne répond pas pour le moment. Réessayez dans un instant.",
    SLOT_HAS_NO_SAMPLE: "Cette photo a été ajoutée par le studio : il n'y a pas d'exemple à restaurer.",

    // réglages, équipe, remises
    ROLE_NAME_TAKEN: "Un rôle porte déjà ce nom. Essayez un autre nom.",
    ROLE_NOT_FOUND: "Ce rôle n'existe plus.",
    STAFF_NOT_FOUND: "Nous n'avons pas trouvé ce membre de l'équipe.",
    PROMOTION_INVALID: (d: string) =>
      /name/i.test(d)
        ? "Donnez un nom à la remise."
        : /between 1% and 90%/.test(d)
          ? "Saisissez une remise entre 1 % et 90 %."
          : /amount/i.test(d)
            ? "Saisissez le montant à déduire."
            : "Vérifiez les détails de la remise.",
    PROMOTION_NOT_FOUND: "Cette remise n'existe plus.",
    RESOURCE_NOT_FOUND: "Cette cabine n'existe plus.",
    OVERRIDE_NOT_FOUND: "Cette fermeture ou absence n'existe plus.",
    LOCATION_NOT_FOUND: "Le studio est introuvable.",
    EMAIL_DELIVERY_NOT_FOUND: "Cet e-mail est introuvable.",
    NOTIFICATION_NOT_FOUND: "Cette notification n'existe plus.",

    // assistant IA
    AI_ASSISTANT_DISABLED:
      "L'assistant IA est désactivé. Une administratrice du studio peut l'activer dans Réglages du studio (il faut aussi une clé API Anthropic sur le serveur).",
    AI_ASSISTANT_NOT_CONFIGURED: "L'assistant IA a besoin d'une clé API Anthropic sur le serveur avant de pouvoir être activé.",
    AI_ASSISTANT_KEY_INVALID: "La clé API de l'assistant IA sur le serveur a été refusée.",
    AI_ASSISTANT_RATE_LIMITED: "L'assistant est occupé. Réessayez dans une minute.",
    AI_ASSISTANT_UNAVAILABLE: "Impossible de joindre l'assistant. Réessayez dans un instant.",
    PROPOSAL_NOT_FOUND: "Cette suggestion a expiré ou a déjà été appliquée.",
    PROPOSAL_FAILED: (d: string) => {
      const g = pick(d, /^The change wasn't applied: (.+)$/);
      return g ? `La modification n'a pas été appliquée : ${g[0]}` : "La modification n'a pas été appliquée.";
    },
  },
};

export default errors;
