import { ApiError, tokenStore, verifyCheckout } from "@/lib/api";
import { findGuestOrder, getGuestCheckout, PAID_STATUSES } from "@/lib/guestCheckout";

/** The checkout this browser started last. Kept in localStorage (not sessionStorage) so a bag that was
 *  paid in a tab that then closed can still be recognised and emptied on the next visit. */
export const LAST_CHECKOUT_KEY = "newlook.lastCheckout";

/** "paid" when the last checkout settled (the bag is already booked and must be emptied), "open" while it
 *  still waits for payment, "gone" when it expired / failed or can't be checked. */
export async function lastCheckoutState(): Promise<"paid" | "open" | "gone" | null> {
  const id = typeof window === "undefined" ? null : window.localStorage.getItem(LAST_CHECKOUT_KEY);
  if (!id) return null;
  try {
    const guest = findGuestOrder(id);
    const s = guest ? await getGuestCheckout(id, guest.order_link_token) : tokenStore.get() ? await verifyCheckout(id) : null;
    if (!s) return null;
    if (PAID_STATUSES.has(s.status)) return "paid";
    return s.status === "AWAITING_PAYMENT" ? "open" : "gone";
  } catch (e) {
    return e instanceof ApiError && (e.status === 403 || e.status === 404) ? "gone" : null;
  }
}
