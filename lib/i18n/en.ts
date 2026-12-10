/**
 * English messages: the source of truth for every customer-facing string (site, booking, shop,
 * checkout, academy, student portal) plus API error messages. fr.ts must have the same shape:
 * a missing French key is a type error. Console (admin) strings live in ./admin to keep them out
 * of the public bundle.
 */
import academy from "./messages/en/academy";
import account from "./messages/en/account";
import auth from "./messages/en/auth";
import booking from "./messages/en/booking";
import cart from "./messages/en/cart";
import checkout from "./messages/en/checkout";
import common from "./messages/en/common";
import errors from "./messages/en/errors";
import home from "./messages/en/home";
import nav from "./messages/en/nav";
import order from "./messages/en/order";
import services from "./messages/en/services";
import shop from "./messages/en/shop";
import student from "./messages/en/student";
import students from "./messages/en/students";
import whatsapp from "./messages/en/whatsapp";

const en = { common, nav, home, services, booking, shop, cart, checkout, order, auth, account, academy, student, students, whatsapp, errors };

export type Messages = typeof en;
export default en;
