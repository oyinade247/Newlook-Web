"use client";

import clsx from "clsx";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/providers";
import { getWallet } from "@/lib/api";
import { fcfa } from "@/lib/format";
import { useT } from "@/lib/i18n/client";

/**
 * "Use my credit" at checkout. Shows the signed-in client's balance when they have some, hides when
 * they have none, and falls back to the plain option if the balance can't be read.
 */
export function StoreCreditOption({ checked, onChange, className }: { checked: boolean; onChange: (v: boolean) => void; className?: string }) {
  const { user } = useAuth();
  const { t } = useT();
  // undefined = not known yet / unreadable, number = the balance.
  const [balance, setBalance] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    let live = true;
    getWallet()
      .then((w) => live && setBalance(w.balance_minor ?? 0))
      .catch(() => live && setBalance(undefined));
    return () => {
      live = false;
    };
  }, [user]);

  // Nothing to spend: don't offer it (and don't send it).
  useEffect(() => {
    if (balance === 0 && checked) onChange(false);
  }, [balance, checked, onChange]);

  if (balance === 0) return null;
  return (
    <label data-store-credit-option className={clsx("flex min-h-11 items-center gap-3 text-small", balance ? "text-pearl" : "text-ash", className)}>
      <input type="checkbox" className="size-4 shrink-0 accent-magenta" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {balance ? t.checkout.storeCreditBalance({ amount: fcfa(balance) }) : t.checkout.storeCredit}
    </label>
  );
}
