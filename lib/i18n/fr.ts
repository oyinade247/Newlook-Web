/** French messages: same shape as en.ts (enforced by the Messages type). */
import type { Messages } from "./en";
import academy from "./messages/fr/academy";
import account from "./messages/fr/account";
import auth from "./messages/fr/auth";
import booking from "./messages/fr/booking";
import cart from "./messages/fr/cart";
import checkout from "./messages/fr/checkout";
import common from "./messages/fr/common";
import errors from "./messages/fr/errors";
import home from "./messages/fr/home";
import nav from "./messages/fr/nav";
import order from "./messages/fr/order";
import services from "./messages/fr/services";
import shop from "./messages/fr/shop";
import student from "./messages/fr/student";
import students from "./messages/fr/students";
import whatsapp from "./messages/fr/whatsapp";

const fr: Messages = { common, nav, home, services, booking, shop, cart, checkout, order, auth, account, academy, student, students, whatsapp, errors };

export default fr;
