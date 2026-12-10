"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from "react";

import { ApiError, api, login as apiLogin, me as apiMe, register as apiRegister, tokenStore } from "@/lib/api";
import type { Addon, Cohort, KitTier, Service, User } from "@/lib/types";

/* =============================================================================================
   Cart: mirrors one backend checkout session (one visit of up to 4 treatments + retail items +
   one cohort seat).
   ============================================================================================= */

/** One treatment in the visit, priced and timed by the visit quote. */
export type CartTreatment = {
  service: Service;
  addons: Addon[];
  startUtc: string;
  endUtc: string;
  staffId: string | null;
  /** What the client pays for this treatment, after any festival discount. */
  totalMinor: number;
  priceBeforeDiscountMinor: number;
  discountMinor: number;
  promotionName: string | null;
  durationMins: number;
  bufferMins: number;
};

/** Treatments booked back to back on one day, paid together. */
export type CartVisit = {
  treatments: CartTreatment[];
  payDepositOnly: boolean;
};

/** @deprecated single-treatment shape from the first cart version; migrated into a visit on load. */
export type CartAppointment = Omit<CartTreatment, "priceBeforeDiscountMinor" | "discountMinor" | "promotionName"> & {
  payDepositOnly: boolean;
  priceBeforeDiscountMinor?: number;
  discountMinor?: number;
  promotionName?: string | null;
};

export type CartItem = {
  variantId: string;
  productName: string;
  variantName: string;
  priceMinor: number;
  quantity: number;
  maxQty: number;
};

export type CartAcademy = {
  cohort: Cohort;
  kitTier: KitTier;
  plan: "FULL_UPFRONT" | "SPLIT_DEPOSIT";
  /** Deposit the studio agreed for this student when approving their application (minor units). */
  depositOverrideMinor?: number | null;
};

type CartState = { visit: CartVisit | null; items: CartItem[]; academy: CartAcademy | null };

type CartAction =
  | { type: "hydrate"; state: CartState }
  | { type: "setVisit"; visit: CartVisit | null }
  | { type: "addItem"; item: CartItem }
  | { type: "setQty"; variantId: string; quantity: number }
  | { type: "setAcademy"; academy: CartAcademy | null }
  | { type: "clear" };

const EMPTY: CartState = { visit: null, items: [], academy: null };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "hydrate":
      return action.state;
    case "setVisit":
      return { ...state, visit: action.visit && action.visit.treatments.length ? action.visit : null };
    case "addItem": {
      const existing = state.items.find((i) => i.variantId === action.item.variantId);
      if (existing) {
        const quantity = Math.min(existing.quantity + action.item.quantity, existing.maxQty);
        return { ...state, items: state.items.map((i) => (i.variantId === existing.variantId ? { ...i, quantity } : i)) };
      }
      return { ...state, items: [...state.items, action.item] };
    }
    case "setQty":
      return {
        ...state,
        items: state.items
          .map((i) => (i.variantId === action.variantId ? { ...i, quantity: Math.min(action.quantity, i.maxQty) } : i))
          .filter((i) => i.quantity > 0),
      };
    case "setAcademy":
      return { ...state, academy: action.academy };
    case "clear":
      return EMPTY;
  }
}

/** Reads a stored cart, upgrading the old single-appointment shape into a one-treatment visit. */
function hydrateCart(raw: Partial<CartState> & { appointment?: CartAppointment | null }): CartState {
  const { appointment, ...rest } = raw;
  const state: CartState = { ...EMPTY, ...rest };
  if (!state.visit && appointment) {
    const { payDepositOnly, ...t } = appointment;
    state.visit = {
      payDepositOnly,
      treatments: [
        {
          ...t,
          priceBeforeDiscountMinor: t.priceBeforeDiscountMinor ?? t.totalMinor,
          discountMinor: t.discountMinor ?? 0,
          promotionName: t.promotionName ?? null,
        },
      ],
    };
  }
  return state;
}

/** What one treatment asks for today when the client pays the deposit only. */
export function treatmentDepositMinor(t: CartTreatment): number {
  return Math.min(t.totalMinor, Math.max(t.service.min_deposit_minor, Math.round((t.totalMinor * t.service.deposit_percentage) / 100)));
}

export function visitTotals(v: CartVisit) {
  const totalMinor = v.treatments.reduce((n, t) => n + t.totalMinor, 0);
  const discountMinor = v.treatments.reduce((n, t) => n + t.discountMinor, 0);
  const durationMins = v.treatments.reduce((n, t) => n + t.durationMins, 0);
  const nowMinor = v.payDepositOnly ? v.treatments.reduce((n, t) => n + treatmentDepositMinor(t), 0) : totalMinor;
  const first = v.treatments[0]!;
  const last = v.treatments[v.treatments.length - 1]!;
  const depositPossible = v.treatments.some((t) => t.service.deposit_percentage < 100);
  return { totalMinor, discountMinor, durationMins, nowMinor, startUtc: first.startUtc, endUtc: last.endUtc, depositPossible };
}

type CartContextValue = CartState & {
  count: number;
  totalNowMinor: number;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  setVisit: (v: CartVisit | null) => void;
  addItem: (i: CartItem) => void;
  setQty: (variantId: string, quantity: number) => void;
  setAcademy: (a: CartAcademy | null) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const CART_KEY = "newlook.cart.v1";

function academyNowMinor(a: CartAcademy): number {
  const total = a.cohort.base_tuition_minor + a.kitTier.kit_price_minor;
  if (a.plan === "FULL_UPFRONT") return total;
  if (a.depositOverrideMinor) return Math.max(1, Math.min(total, a.depositOverrideMinor));
  return academyDepositMinor(total, a.cohort);
}

/** Deposit to confirm a place, as the API computes it: the larger of the fixed minimum and the percentage, capped at the total. */
export function academyDepositMinor(total: number, c: { min_deposit_minor: number; min_deposit_bps: number }): number {
  return Math.min(total, Math.max(c.min_deposit_minor, Math.ceil((total * c.min_deposit_bps) / 10_000)));
}


const BAG_MAX_AGE_MS = 3 * 24 * 3_600_000;

const isEmptyCart = (c: CartState | null) => !c || (!c.visit && !c.items.length && !c.academy);

function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, EMPTY);
  const [isOpen, setOpen] = useState(false);
  // Each account has its own bag ("guest" when signed out), so bags never mix between people, the admin
  // console or the student portal. `loadedFor` is the owner whose bag is in `state` right now.
  const { user, loading: authLoading } = useAuth();
  const owner = authLoading ? null : (user?.id ?? "guest");
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!owner) return;
    const read = (key: string): CartState | null => {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return null;
        const { savedAt, ...stored } = JSON.parse(raw) as Parameters<typeof hydrateCart>[0] & { savedAt?: number };
        // A bag left untouched for 3 days starts fresh: prices, stock and free times have moved on.
        if (savedAt && Date.now() - savedAt > BAG_MAX_AGE_MS) return null;
        const bag = hydrateCart(stored);
        // A treatment whose time has passed (or starts within 30 minutes) can't be booked any more.
        const soonest = Date.now() + 30 * 60_000;
        if (bag.visit?.treatments.some((t) => new Date(t.startUtc).getTime() < soonest)) bag.visit = null;
        return bag;
      } catch {
        return null; // a corrupt bag is simply dropped
      }
    };
    // One-time move of the old single shared bag into the visitor's bag.
    const legacy = window.localStorage.getItem(CART_KEY);
    if (legacy !== null) {
      if (!window.localStorage.getItem(`${CART_KEY}:guest`)) window.localStorage.setItem(`${CART_KEY}:guest`, legacy);
      window.localStorage.removeItem(CART_KEY);
    }
    let bag = read(`${CART_KEY}:${owner}`);
    // A visitor who fills a bag and then signs in (e.g. to book) keeps it, if their account's bag is empty.
    // Team accounts never take over a customer's bag.
    if (owner !== "guest" && isEmptyCart(bag) && user?.role === "CUSTOMER") {
      const guest = read(`${CART_KEY}:guest`);
      if (!isEmptyCart(guest)) {
        bag = guest;
        window.localStorage.removeItem(`${CART_KEY}:guest`);
      }
    }
    dispatch({ type: "hydrate", state: bag ?? EMPTY });
    setOpen(false);
    setLoadedFor(owner);
    // A bag paid in a tab that closed before the confirmation page is already booked: empty it, so the
    // same visit can't be paid twice.
    void import("@/lib/lastCheckout").then(async ({ lastCheckoutState, LAST_CHECKOUT_KEY }) => {
      const st = await lastCheckoutState();
      if (st === "paid") dispatch({ type: "clear" });
      if (st === "paid" || st === "gone") window.localStorage.removeItem(LAST_CHECKOUT_KEY);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the owner changes
  }, [owner]);

  useEffect(() => {
    if (owner && loadedFor === owner) window.localStorage.setItem(`${CART_KEY}:${owner}`, JSON.stringify({ ...state, savedAt: Date.now() }));
  }, [state, owner, loadedFor]);

  // Students book no treatments online: a treatment left in the bag from before they enrolled is dropped
  // (checkout would refuse it with STUDENT_BOOKING_NOT_ALLOWED anyway).
  const { isStudent } = useStudentStatus();
  useEffect(() => {
    if (isStudent && loadedFor === owner && state.visit) dispatch({ type: "setVisit", visit: null });
  }, [isStudent, loadedFor, owner, state.visit]);

  const value = useMemo<CartContextValue>(() => {
    const count =
      (state.visit?.treatments.length ?? 0) + state.items.reduce((n, i) => n + i.quantity, 0) + (state.academy ? 1 : 0);
    const apptNow = state.visit ? visitTotals(state.visit).nowMinor : 0;
    const totalNowMinor =
      apptNow + state.items.reduce((n, i) => n + i.priceMinor * i.quantity, 0) + (state.academy ? academyNowMinor(state.academy) : 0);
    return {
      ...state,
      count,
      totalNowMinor,
      isOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
      setVisit: (visit) => dispatch({ type: "setVisit", visit }),
      addItem: (item) => dispatch({ type: "addItem", item }),
      setQty: (variantId, quantity) => dispatch({ type: "setQty", variantId, quantity }),
      setAcademy: (academy) => dispatch({ type: "setAcademy", academy }),
      clear: () => dispatch({ type: "clear" }),
    };
  }, [state, isOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <Providers>");
  return ctx;
}

/* =============================================================================================
   Auth: Bearer token in localStorage, user profile from /auth/me.
   ============================================================================================= */

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (body: { email: string; password: string; full_name: string; phone_e164: string; date_of_birth?: string }) => Promise<void>;
  signOut: () => void;
  /** Store a session obtained elsewhere (Google sign-in) and load the profile. */
  acceptSession: (token: string) => Promise<User | null>;
  /** Reload the profile (after editing it). */
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      setUser(await apiMe());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) tokenStore.clear();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      signIn: async (email, password) => {
        const res = await apiLogin(email, password);
        tokenStore.set(res.access_token);
        setUser(res.user);
      },
      signUp: async (body) => {
        const res = await apiRegister(body);
        tokenStore.set(res.access_token);
        setUser(res.user);
      },
      signOut: () => {
        tokenStore.clear();
        setUser(null);
      },
      acceptSession: async (token) => {
        tokenStore.set(token);
        try {
          const me = await apiMe();
          setUser(me);
          return me;
        } catch {
          tokenStore.clear();
          setUser(null);
          return null;
        }
      },
      refreshUser: refresh,
    }),
    [user, loading, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <Providers>");
  return ctx;
}

/* =============================================================================================
   Student status: a client with a confirmed academy enrolment is a "student". Students book
   classes (not treatments) and shop academy supplies only; the site adapts to that.
   ============================================================================================= */

/** Who is looking at the site: decides which areas (treatments, academy, client shop) are shown. */
export type Audience = "visitor" | "client" | "student" | "staff";

type StudentContextValue = {
  isStudent: boolean;
  /** False until the status for the signed-in account is known (a cached flag counts as known). */
  ready: boolean;
  audience: Audience;
  /** Re-check, e.g. after an enrolment is confirmed. */
  refresh: () => Promise<void>;
};

const StudentContext = createContext<StudentContextValue | null>(null);
const STUDENT_KEY = "newlook.student";
type CachedStudent = { userId: string; isStudent: boolean };

/** The flag from the account that last checked, so a returning student sees the right site at once. */
function readCachedStudent(): CachedStudent | null {
  try {
    if (!tokenStore.get()) return null;
    const raw = window.localStorage.getItem(STUDENT_KEY);
    return raw ? (JSON.parse(raw) as CachedStudent) : null;
  } catch {
    return null;
  }
}

function StudentProvider({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [state, setState] = useState<{ userId: string | null; isStudent: boolean; checked: boolean }>({
    userId: null,
    isStudent: false,
    checked: false,
  });
  // Read after mount so the server render and the first client render match.
  const [cached, setCached] = useState<CachedStudent | null>(null);
  useEffect(() => setCached(readCachedStudent()), []);

  const check = useCallback(async (u: User | null) => {
    if (!u || u.role !== "CUSTOMER") {
      // Signed-out visitors and team accounts are never students.
      setState({ userId: u?.id ?? null, isStudent: false, checked: true });
      setCached(null);
      try {
        window.localStorage.removeItem(STUDENT_KEY);
      } catch {
        /* storage blocked */
      }
      return;
    }
    try {
      const res = await api<{ is_student: boolean }>("/academy/me/status", { auth: true, cache: "no-store" });
      const next = { userId: u.id, isStudent: Boolean(res.is_student) };
      setState({ ...next, checked: true });
      setCached(next);
      window.localStorage.setItem(STUDENT_KEY, JSON.stringify(next));
    } catch {
      // Unknown: keep what we knew for this account, else treat it as a client.
      setState((s) => ({ userId: u.id, isStudent: s.userId === u.id ? s.isStudent : false, checked: true }));
    }
  }, []);

  // Once per signed-in account; signing in or out checks again.
  const userId = user?.id ?? null;
  const role = user?.role ?? null;
  useEffect(() => {
    if (loading) return;
    void check(user);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-check when the account changes, not on profile edits
  }, [userId, role, loading, check]);

  const value = useMemo<StudentContextValue>(() => {
    const staff = Boolean(user && user.role !== "CUSTOMER");
    const live = state.checked && state.userId === userId;
    // Until the live answer arrives, trust the cached flag for this account (or for the stored token
    // while /auth/me is still loading), so a student doesn't see the client site flash first.
    const fromCache = !live && cached && (!user || cached.userId === user.id) ? cached.isStudent : null;
    const isStudent = !staff && (live ? state.isStudent : (fromCache ?? false));
    const ready = live || fromCache !== null || (!loading && !user);
    const audience: Audience = staff ? "staff" : isStudent ? "student" : user || fromCache === false ? "client" : "visitor";
    return { isStudent, ready, audience, refresh: () => check(user) };
  }, [user, userId, loading, state, cached, check]);

  return <StudentContext.Provider value={value}>{children}</StudentContext.Provider>;
}

/** `{ isStudent, ready, audience }` for the signed-in account: fetched once, cached, reset on sign-out. */
export function useStudentStatus(): StudentContextValue {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudentStatus must be used inside <Providers>");
  return ctx;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <StudentProvider>
        <CartProvider>{children}</CartProvider>
      </StudentProvider>
    </AuthProvider>
  );
}
