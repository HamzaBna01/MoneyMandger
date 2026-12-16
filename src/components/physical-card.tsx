"use client";

import { MoneyValue } from "@/components/money-visibility";
import { Wallet, Wifi, Star } from "lucide-react";
import { useDict } from "@/components/i18n-provider";
import { designOf, finishes, networkOf, type CardAppearance } from "@/lib/card-appearance";
import styles from "./physical-card.module.css";

interface Props extends CardAppearance {
  name: string;
  typeLabel: string;
  balanceLabel: string;
  amount: string;
  main?: boolean;
}

export function PhysicalCard({ name, typeLabel, balanceLabel, amount, main, cardDesign, cardNetwork, cardNetworkName }: Props) {
  const dict = useDict();
  const design = designOf(cardDesign);
  const finish = finishes[design];
  const network = networkOf(cardNetwork);
  return (
    <span className={styles.card} data-design={design} style={{ color: finish.ink, backgroundColor: finish.base, "--shine": finish.shine } as React.CSSProperties}>
      <span aria-hidden className={design === "Light Green" ? styles.rings : styles.engraving}>
        {design !== "Light Green" && [0, 1, 2, 3].map(tile => <i key={tile} />)}
      </span>
      <span className={styles.line}>
        <strong className="min-w-0 truncate">{name}</strong>
        {main && <Star aria-label={dict.accounts.mainBadge} className="size-3.5 shrink-0 fill-current" />}
        <span className="ms-auto inline-flex shrink-0 items-center gap-1 text-[.78em] font-semibold"><Wallet className="size-[1.1em]" />Barakah</span>
      </span>
      <span aria-hidden className={styles.hardware}><i className={styles.chip} /><Wifi className="size-[1.3em] rotate-90" /></span>
      <span className={styles.line}>
        <span className="min-w-0 flex-1">
          <span className="block text-[.56em] font-semibold uppercase tracking-[.14em]">{balanceLabel}</span>
          <bdi dir="ltr" className="block break-words text-[1.25em] font-bold leading-tight tabular-nums"><MoneyValue>{amount}</MoneyValue></bdi>
        </span>
        <span className="flex max-w-[38%] flex-col items-end gap-1 text-end">
          <span className="text-[.6em]">{typeLabel}</span>
          {network === "Mastercard" ? (
            <span role="img" aria-label="Mastercard" className={styles.mastercard} />
          ) : network !== "None" && (
            <span data-network={network} className={styles.wordmark}>{network === "Other" ? cardNetworkName : network === "Visa" ? "VISA" : network}</span>
          )}
        </span>
      </span>
    </span>
  );
}
