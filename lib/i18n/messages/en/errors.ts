/**
 * API error messages keyed by the backend's stable problem+json `code`.
 * A string replaces the API's English `detail`; a function receives that detail so it can keep
 * studio-written names (treatment, option group) the API put in it. Codes not listed fall back to
 * the API's detail as sent. Add a code here and in fr/errors.ts (the type makes both required).
 */

export type ErrorText = string | ((detail: string) => string);

/** Pull the quoted name(s) out of an API detail, e.g. "Choose a shape to continue." -> ["shape"]. */
export const pick = (detail: string, re: RegExp): [string, string, string] | null => {
  const m = detail.match(re);
  return m ? [m[1] ?? "", m[2] ?? "", m[3] ?? ""] : null;
};

const codes = {
  // network / generic
  NETWORK_UNREACHABLE: "Can't reach the studio server. Check your connection and try again.",
  UPLOAD_FAILED: "The upload didn't finish. Check your connection and try again.",
  HTTP_ERROR: "Something went wrong. Try again.",
  INTERNAL_SERVER_ERROR: "Something went wrong on our side. Try again in a moment.",
  DATABASE_CAPACITY_EXHAUSTED: "The studio system is very busy right now. Try again in a moment.",
  VALIDATION_ERROR: (d: string) => d || "Some details aren't valid. Check the form and try again.",
  UNAUTHENTICATED: "Your session has ended. Sign in again to continue.",
  INSUFFICIENT_PERMISSIONS: "Your account doesn't have permission to do this.",
  FORBIDDEN: "Your account doesn't have permission to do this.",
  CONFLICT: "That didn't go through because something changed. Try again.",
  VERSION_CONFLICT: "Someone else changed this a moment ago. Reload and try again.",
  STALE_APPOINTMENT_VERSION: "This booking was just changed by someone else. Reload and try again.",
  STALE_TEMPLATE_VERSION: "This design was changed elsewhere. Reload and try again.",
  IDEMPOTENCY_KEY_REQUIRED: "Something went wrong. Try again.",
  PAYMENT_GATEWAY_UNAVAILABLE: "The payment service isn't answering right now. Nothing was charged. Try again in a moment.",

  // booking: times
  SLOT_ALREADY_BOOKED: "Sorry, that time has just been taken. Please pick another time.",
  SLOT_UNAVAILABLE: "That time isn't available any more. Please pick another time.",
  SLOT_TEMPORARILY_LOCKED: "Someone is booking that time right now. Pick another time or try again in a few minutes.",
  SLOT_BLOCKED_BY_OVERRIDE: "The artist isn't available at that time. Please pick another time.",
  STUDIO_CLOSED: "The studio is closed at that time. Pick a time within opening hours.",
  SLOT_IN_PAST: "That time has already passed. Pick a later time.",
  TOO_EARLY_TO_START: "This treatment starts later. You can start it from an hour before its time.",
  BUSINESS_LINE_OFF: "These treatments aren't offered online right now. Pick another treatment or message the studio.",
  BUSINESS_LINE_IN_USE: "This business line still has treatments, so it can't be deleted. Switch it off instead to hide it from clients.",
  BUSINESS_LINE_EXISTS: "A business line with this code already exists. Choose a different code.",
  TOO_EARLY_TO_COMPLETE: "This treatment hasn't reached its start time yet, so it can't be marked complete.",
  RESCHEDULE_TOO_LATE: (d: string) => {
    const g = pick(d, /up to (\d+) hours?/);
    return g
      ? `Bookings can be moved online up to ${g[0]} hours before the start. Message the studio to change it.`
      : "It's too late to move this booking online. Message the studio to change it.";
  },
  RESOURCE_UNAVAILABLE: "All the treatment rooms are in use at that time. Please pick another time.",
  CUSTOMER_SLOT_OVERLAP: "You already have a booking at that time. Pick another time.",
  STAFF_NOT_QUALIFIED: "That artist doesn't offer this treatment. Pick another artist or let us choose.",
  UNPAID_NOSHOW_PENALTY_BLOCK: "There's an unpaid missed-appointment fee on this account. Please settle it before booking again.",
  INVALID_APPOINTMENT_STATE: "This booking can't be changed in its current state. Reload to see the latest.",
  APPOINTMENT_NOT_FOUND: "We couldn't find that booking.",
  SERVICE_NOT_FOUND: "This treatment isn't available any more.",
  CLIENT_UNDER_MINIMUM_AGE: "This treatment has a minimum age, and the client is too young for it.",
  ADULT_18_PLUS_REQUIRED: "This treatment is for clients aged 18 or over only.",
  PRECHECKOUT_SAFETY_UNCONFIRMED: "Please confirm the safety questions before booking this treatment.",
  INFILL_TOO_SOON: "It's a little early for an infill. Choose a full set, or book a later date.",
  INFILL_WINDOW_EXCEEDED: "It's been too long since your last set for an infill. Choose a full set instead.",
  INFILL_NO_PRIOR_FULL_SET: "An infill needs a full set done at the studio first. Choose a full set instead.",
  MAX_CONSECUTIVE_INFILLS_REACHED: "You've had the maximum number of infills in a row. It's time for a full set.",
  ADDON_NOT_FOUND: "One of the extras isn't available any more. Remove it and try again.",
  INCOMPATIBLE_ADDON: "One of the extras can't be added to this treatment.",
  ADDON_MAX_QUANTITY_EXCEEDED: "That's more of this extra than we can add.",

  // booking: options and visits (names come from the studio's own catalogue)
  OPTION_GROUP_REQUIRED: (d: string) => {
    const g = pick(d, /^Choose an? (.+?) to continue\.?$/);
    return g ? `Choose a ${g[0]} to continue.` : d;
  },
  OPTION_GROUP_SINGLE_CHOICE: (d: string) => {
    const g = pick(d, /^Choose only one (.+?)\.?$/);
    return g ? `Choose only one ${g[0]}.` : d;
  },
  OPTION_CHOICES_CONFLICT: (d: string) => {
    const g = pick(d, /^(.+?) can't be combined with (.+?)\.?$/);
    return g ? `${g[0]} can't be combined with ${g[1]}.` : d;
  },
  OPTION_CHOICE_REQUIRES: (d: string) => {
    const g = pick(d, /^(.+?) needs (.+?)\.?$/);
    return g ? `${g[0]} needs ${g[1]}.` : d;
  },
  OPTION_RULE_INVALID: "A choice can't need or exclude itself.",
  VISIT_TREATMENTS_CONFLICT: (d: string) => {
    const g = pick(d, /^(.+?) can't be booked in the same visit as (.+?)\.?$/);
    return g ? `${g[0]} can't be booked in the same visit as ${g[1]}.` : d;
  },
  VISIT_TREATMENT_REQUIRES: (d: string) => {
    const g = pick(d, /^(.+?) needs (.+?) in the same visit\.?$/);
    return g ? `${g[0]} needs ${g[1]} in the same visit.` : d;
  },
  VISIT_DUPLICATE_TREATMENT: "The same treatment is in this visit twice.",
  VISIT_TOO_MANY_TREATMENTS: (d: string) => {
    const g = pick(d, /up to (\d+) treatments/);
    return g ? `Book up to ${g[0]} treatments in one visit.` : d;
  },
  VISIT_RULE_INVALID: "A treatment can't need or exclude itself.",

  // compliance
  ID_VERIFICATION_REQUIRED: "This treatment needs a verified photo ID. Upload yours from your booking.",
  ID_NOT_VERIFIED: "Your photo ID hasn't been checked by the studio yet.",
  ID_DOCUMENT_EXPIRED: "This ID expires before the appointment date. Please use a valid ID.",
  INVALID_EXTRACTED_DOB: "Check the date of birth: it can't be in the future.",
  INVALID_DOCUMENT_TYPE_FOR_ROLE: "Please use a government photo ID (national ID card, passport or driving licence).",
  COMPLIANCE_GATE_UNSATISFIED: "The consent form and photo ID must be cleared before check-in.",
  WAIVER_ALREADY_SUBMITTED: "This consent form has already been sent for this booking.",
  WAIVER_REQUIRED_ANSWER_MISSING: "Please answer every required question.",
  WAIVER_TEMPLATE_NOT_FOUND: "This consent form isn't available right now. Please contact the studio.",
  APPOINTMENT_NOT_ELIGIBLE_FOR_WAIVER: "This booking can't take a consent form in its current state.",
  MINOR_GUARDIAN_CONSENT_REQUIRED: "A parent or guardian must sign, with verified IDs, for clients under 18.",
  UNSUPPORTED_IMAGE_FORMAT: "Upload a JPEG or PNG photo.",
  UPLOAD_URL_EXPIRED: "The upload link expired. Try again.",
  FILE_CHECKSUM_MISMATCH: "The file didn't upload correctly. Try again.",

  // accounts and sign-in
  INVALID_CREDENTIALS: "That email and password don't match. Check them and try again.",
  ACCOUNT_INACTIVE: "This account has been switched off. Please contact the studio.",
  EMAIL_ALREADY_EXISTS: "This email already has an account. Sign in instead.",
  PHONE_ALREADY_EXISTS: "This phone number already has an account. Sign in, or use another number.",
  INVALID_EMAIL: "Enter a valid email address.",
  INVALID_PHONE_E164: "Enter the phone number with its country code, for example +225 07 01 23 45 67.",
  PASSWORD_UNCHANGED: "The new password must be different from the current one.",
  PASSWORD_NOT_SET: "This account signs in with Google and has no password to change.",
  ACCOUNT_EXISTS_SIGN_IN: "This email already has an account. Sign in to pay, so the order is saved to your account.",
  PHONE_BELONGS_TO_ACCOUNT: "This phone number belongs to an account. Sign in to pay, or use another number.",
  GOOGLE_ACCOUNT_CONFLICT: "This Google account is linked to a different New Look account.",
  GOOGLE_EMAIL_NOT_VERIFIED: "Your Google email address isn't verified yet.",
  GOOGLE_AUTH_CUSTOMERS_ONLY: "Team members sign in with their email and password.",
  GOOGLE_OAUTH_UNAVAILABLE: "Google sign-in isn't available right now. Use your email and password.",
  INVALID_GOOGLE_TOKEN: "Google sign-in didn't finish. Try again.",

  // checkout, shop and orders
  GUEST_CHECKOUT_RATE_LIMITED: "Too many orders from this connection. Wait a few minutes, or sign in to continue.",
  GUEST_CHECKOUT_RETRY: "Please try again.",
  EMPTY_CHECKOUT_CART: "Your basket is empty.",
  INSUFFICIENT_STOCK: "Sorry, we don't have enough of this item in stock. Lower the quantity or choose another item.",
  STOCK_HOLD_EXPIRED: "Sorry, this item sold out while you were paying. Your basket has been kept: please check it again.",
  SKU_NOT_STOCKED_IN_POOL: "This item isn't stocked at the studio right now.",
  VARIANT_NOT_AVAILABLE: "This item isn't available any more.",
  VARIANT_INACTIVE: "One of the items isn't available any more.",
  VARIANT_NOT_FOUND: "One of the items isn't available any more.",
  PRODUCT_NOT_FOUND: "This product isn't available any more.",
  ORDER_LINK_INVALID: "This order link isn't valid. Check the link in your email, or contact the studio.",
  ORDER_NOT_FOUND: "We couldn't find this order.",
  CHECKOUT_SESSION_NOT_FOUND: "We couldn't find this payment. If you were charged, please contact the studio.",
  CHECKOUT_VERTICAL_UNAVAILABLE: "This kind of payment isn't available right now.",
  INVALID_CURRENCY: "Payments are in FCFA only.",
  SHIPPING_ADDRESS_REQUIRED: "Add a delivery address to continue.",
  PICKUP_APPOINTMENT_REQUIRED: "Choose the appointment where you'll collect your order.",
  INVALID_PICKUP_APPOINTMENT: "Collecting at an appointment needs an upcoming booking.",
  ORDER_NOT_PAYABLE: "This order can't be paid in its current state.",
  ORDER_NOT_READYABLE: "Only paid studio-pickup orders being prepared can be marked ready.",
  ORDER_NOT_SHIPPABLE: "Only paid delivery orders being prepared can be shipped.",
  ORDER_NOT_FULFILLABLE: "This order can't be handed over in its current state.",
  ORDER_NOT_RELEASABLE: "This order can't be released in its current state.",
  ORDER_NOT_RECOVERABLE: "This order can't be recovered in its current state.",
  ORDER_NOT_ELIGIBLE_FOR_DELIVERY_CONVERSION: "Only paid appointment-pickup orders waiting for pickup can switch to delivery.",
  RETAIL_ORDER_ALREADY_EXISTS: "This payment already has a shop order.",

  // billing
  INVOICE_ALREADY_PAID: "This bill is already paid.",
  INVOICE_NOT_FOUND: "We couldn't find this bill.",
  INVALID_INVOICE_STATE: "This bill can't take a payment in its current state.",
  INVOICE_IS_ONLINE_CHECKOUT:
    "This booking is still waiting for the client to pay online. If they paid you in person, let the online payment lapse and book them again with Paid at the desk.",
  PAYMENT_AMOUNT_INVALID: (d: string) => {
    const g = pick(d, /between ([\d\s.,]+) and ([\d\s.,]+) FCFA/);
    return g ? `Enter an amount between ${g[0].trim()} and ${g[1].trim()} FCFA (what is still owed).` : d;
  },
  NO_BALANCE_DUE: "There's nothing left to pay.",
  REFUND_TRANSACTION_MISSING: "No payment was found for this refund. It needs a manual check.",

  // academy
  COHORT_FULL: "This class is full. Choose another date or contact us for the waiting list.",
  COHORT_NOT_OPEN_FOR_ENROLLMENT: "This class isn't open for enrolment right now.",
  COHORT_NOT_FOUND: "We couldn't find this class.",
  STUDENT_ALREADY_HAS_ACTIVE_HOLD_OR_ENROLLMENT: "You already have a place (or a place on hold) in this class.",
  ENROLLMENT_ALREADY_PAID: "This enrolment is already fully paid.",
  ENROLLMENT_NOT_FOUND: "We couldn't find this enrolment.",
  ENROLLMENT_BALANCE_UNPAID: "This enrolment still has a balance to pay.",
  KIT_TIER_NOT_FOUND: "This starter kit isn't available any more.",
  KIT_TIER_PROGRAM_MISMATCH: "This starter kit doesn't belong to this course.",
  COHORT_CAPACITY_BELOW_TAKEN: "The class already has more places taken than that. Choose a larger number.",
  COHORT_CAPACITY_LOCKED: "This class's places can't change any more.",
  COHORT_CODE_EXISTS: "A class with this code already exists.",
  PROGRAM_CODE_EXISTS: "A course with this code already exists.",
  KIT_TIER_CODE_EXISTS: "A kit with this code already exists for this course.",
  INVALID_COHORT_STATE: "The class can't move to that status from its current one.",
  INVALID_ENROLLMENT_STATE: "This enrolment can't do that in its current state.",
  STUDENT_EMAIL_NOT_FOUND: "No student account uses this email.",
  CERTIFICATE_NOT_FOUND: "No certificate has been issued yet.",
  TEMPLATE_CODE_EXISTS: "A certificate design with this code already exists.",
  TEMPLATE_IS_DEFAULT: "The default design can't be archived. Make another design the default first.",
  TEMPLATE_ARCHIVED: "This design is archived.",
  INVALID_TEMPLATE_CODE: "Use 2 to 48 capital letters, numbers, '_' or '-' for the code.",

  // admin catalogue and products
  CATALOG_ITEM_IN_USE:
    "This has been booked before, so it can't be deleted: past bookings need it. Hide it instead and customers won't see it any more.",
  PRODUCT_HAS_ORDERS:
    "This product has been ordered before, so it can't be deleted: past orders and receipts need it. Hide it instead and it disappears from the shop.",
  PRODUCT_HAS_STOCK: "This product still has stock on hand. Write the stock off (adjust it to 0) first, or hide it instead.",
  PRODUCT_IN_STARTER_KIT: "This product is part of a starter kit. Remove it from the kit first, or hide it instead.",
  PRODUCT_SLUG_ALREADY_EXISTS: "A product with this web address already exists.",
  SKU_ALREADY_EXISTS: "A product variant with this SKU already exists.",
  PRODUCT_TOO_MANY_IMAGES: "This product already has the maximum number of photos.",
  PRODUCT_IMAGE_INVALID: "Each photo needs a web address from the photo upload.",
  PRODUCT_IMAGE_TYPE: "Upload a JPEG, PNG, WebP or AVIF photo.",
  ADDON_IMAGE_INVALID: "Use the photo address from the upload.",
  ADDON_IMAGE_TYPE: "Upload a JPEG, PNG, WebP or AVIF photo.",
  DUPLICATE_ADDON_CODE: "An extra with this code already exists.",
  DUPLICATE_OPTION_GROUP_CODE: "An option group with this code already exists.",
  DUPLICATE_PACKAGE_CODE: "A package with this code already exists.",
  DUPLICATE_RESOURCE_CODE: "A room with this code already exists.",
  DUPLICATE_SKU_CODE: "A treatment with this code already exists.",
  UNSUPPORTED_FILE: "That file isn't an image. Choose a JPEG, PNG, WebP or SVG.",
  STORAGE_NOT_CONFIGURED: "Photo uploads aren't set up on the server yet.",
  STORAGE_UNAVAILABLE: "Photo storage isn't answering right now. Try again in a moment.",
  SLOT_HAS_NO_SAMPLE: "This photo was added by the studio, so there's no sample to restore.",

  // admin settings, team, promotions
  ROLE_NAME_TAKEN: "A role with this name already exists. Try a different name.",
  ROLE_NOT_FOUND: "This role doesn't exist any more.",
  STAFF_NOT_FOUND: "We couldn't find this team member.",
  PROMOTION_INVALID: (d: string) => d,
  PROMOTION_NOT_FOUND: "This discount doesn't exist any more.",
  RESOURCE_NOT_FOUND: "This room doesn't exist any more.",
  OVERRIDE_NOT_FOUND: "This closure or time off doesn't exist any more.",
  LOCATION_NOT_FOUND: "The studio location wasn't found.",
  EMAIL_DELIVERY_NOT_FOUND: "This email wasn't found.",
  NOTIFICATION_NOT_FOUND: "This notification doesn't exist any more.",

  // student / client separation (ADR-16 #34) and class applications (#35)
  STUDENT_BOOKING_NOT_ALLOWED: "Student accounts book classes, not treatments. For a treatment, message us on WhatsApp.",
  STUDENT_SHOP_ACADEMY_ONLY: "Student accounts can only buy academy supplies. Remove the other products from your bag to continue.",
  ACADEMY_SUPPLY_STUDENTS_ONLY: "Academy supplies are for enrolled students. Remove them from your bag to continue.",
  ENROLMENT_NEEDS_APPROVAL: "This class needs the studio's approval first. Apply from the class page and we'll get back to you.",
  APPROVAL_NOT_REQUIRED: "This class doesn't need an application: you can reserve your place directly.",
  APPLICATION_ALREADY_EXISTS: "You've already applied for this class. We'll reply soon.",
  APPLICATION_ALREADY_DECIDED: "This application has already been decided.",
  APPLICATION_NOT_FOUND: "We couldn't find this application.",

  // AI assistant
  AI_ASSISTANT_DISABLED:
    "The AI assistant is switched off. A studio admin can switch it on in Studio settings (it also needs an Anthropic API key on the server).",
  AI_ASSISTANT_NOT_CONFIGURED: "The AI assistant needs an Anthropic API key on the server before it can be switched on.",
  AI_ASSISTANT_KEY_INVALID: "The AI assistant's API key on the server was rejected.",
  AI_ASSISTANT_RATE_LIMITED: "The assistant is busy. Try again in a minute.",
  AI_ASSISTANT_UNAVAILABLE: "The assistant couldn't be reached. Try again shortly.",
  PROPOSAL_NOT_FOUND: "This suggestion has expired or was already applied.",
  PROPOSAL_FAILED: (d: string) => d,
};

export type ErrorCode = keyof typeof codes;

const errors = {
  generic: "Something went wrong. Try again.",
  codes: codes as Record<ErrorCode, ErrorText>,
};

export default errors;
