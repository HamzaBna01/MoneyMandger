"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { formatCents } from "@/lib/money";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useDict } from "./i18n-provider";

const Visibility = createContext({ hidden: false, toggle: () => {} });
export const maskedAmount = "••••";

function subscribe(listener: () => void) {
  window.addEventListener("money-visibility", listener);
  window.addEventListener("focus", listener);
  return () => {
    window.removeEventListener("money-visibility", listener);
    window.removeEventListener("focus", listener);
  };
}

export function MoneyVisibilityProvider({ cookieName, initialHidden, children }: {
  cookieName: string;
  initialHidden: boolean;
  children: ReactNode;
}) {
  const read = () => document.cookie.split("; ").includes(`${cookieName}=1`);
  const hidden = useSyncExternalStore(subscribe, read, () => initialHidden);
  function toggle() {
    document.cookie = `${cookieName}=${read() ? "0" : "1"}; Path=/; Max-Age=31536000; SameSite=Lax`;
    window.dispatchEvent(new Event("money-visibility"));
  }
  return <Visibility.Provider value={{ hidden, toggle }}>{children}</Visibility.Provider>;
}

export function useAmountsHidden() {
  return useContext(Visibility).hidden;
}

export function useMoneyFormatter(format = formatCents) {
  return useAmountsHidden() ? () => maskedAmount : format;
}

export function MoneyToggle() {
  const { hidden, toggle } = useContext(Visibility);
  const t = useDict().common;
  const label = hidden ? t.showAmounts : t.hideAmounts;
  const Icon = hidden ? EyeOff : Eye;
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={label} title={label}>
      <Icon aria-hidden className="size-4.5" />
    </Button>
  );
}

export function MoneyValue({ children }: { children: ReactNode }) {
  const hidden = useAmountsHidden();
  const t = useDict().common;
  return hidden ? <span><span aria-hidden>{maskedAmount}</span><span className="sr-only">{t.amountHidden}</span></span> : children;
}

export function MoneyAmount({ cents, currency, className }: { cents: number; currency: string; className?: string }) {
  return <span className={className}><MoneyValue>{formatCents(cents, currency)}</MoneyValue></span>;
}

export function MoneyInput(props: React.ComponentProps<typeof Input>) {
  const hidden = useAmountsHidden();
  return <Input {...props} inputMode="decimal" type={hidden ? "password" : "text"} autoComplete="off" />;
}
