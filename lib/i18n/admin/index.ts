/**
 * Console (admin) messages, English source of truth + French. Imported only by console code via
 * useAdminT(), so the public site bundle never carries them. fr must match en's shape.
 */
import type { Locale } from "../config";
import academyEn from "./en/academy";
import assistantEn from "./en/assistant";
import brandEn from "./en/brand";
import catalogEn from "./en/catalog";
import certificatesEn from "./en/certificates";
import clientsEn from "./en/clients";
import complianceEn from "./en/compliance";
import frontdeskEn from "./en/frontdesk";
import kitEn from "./en/kit";
import notificationsEn from "./en/notifications";
import ordersEn from "./en/orders";
import overviewEn from "./en/overview";
import paymentsEn from "./en/payments";
import productsEn from "./en/products";
import settingsEn from "./en/settings";
import shellEn from "./en/shell";
import staffEn from "./en/staff";
import studioEn from "./en/studio";
import todayEn from "./en/today";
import academyFr from "./fr/academy";
import assistantFr from "./fr/assistant";
import brandFr from "./fr/brand";
import catalogFr from "./fr/catalog";
import certificatesFr from "./fr/certificates";
import clientsFr from "./fr/clients";
import complianceFr from "./fr/compliance";
import frontdeskFr from "./fr/frontdesk";
import kitFr from "./fr/kit";
import notificationsFr from "./fr/notifications";
import ordersFr from "./fr/orders";
import overviewFr from "./fr/overview";
import paymentsFr from "./fr/payments";
import productsFr from "./fr/products";
import settingsFr from "./fr/settings";
import shellFr from "./fr/shell";
import staffFr from "./fr/staff";
import studioFr from "./fr/studio";
import todayFr from "./fr/today";

const en = {
  shell: shellEn,
  kit: kitEn,
  today: todayEn,
  frontdesk: frontdeskEn,
  studio: studioEn,
  compliance: complianceEn,
  orders: ordersEn,
  overview: overviewEn,
  payments: paymentsEn,
  clients: clientsEn,
  products: productsEn,
  catalog: catalogEn,
  academy: academyEn,
  certificates: certificatesEn,
  settings: settingsEn,
  staff: staffEn,
  brand: brandEn,
  assistant: assistantEn,
  notifications: notificationsEn,
};

export type AdminMessages = typeof en;

const fr: AdminMessages = {
  shell: shellFr,
  kit: kitFr,
  today: todayFr,
  frontdesk: frontdeskFr,
  studio: studioFr,
  compliance: complianceFr,
  orders: ordersFr,
  overview: overviewFr,
  payments: paymentsFr,
  clients: clientsFr,
  products: productsFr,
  catalog: catalogFr,
  academy: academyFr,
  certificates: certificatesFr,
  settings: settingsFr,
  staff: staffFr,
  brand: brandFr,
  assistant: assistantFr,
  notifications: notificationsFr,
};

export const adminMessages: Record<Locale, AdminMessages> = { en, fr };
