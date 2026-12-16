import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PhysicalCard } from "./physical-card";
import type { CardAppearance } from "@/lib/card-appearance";
import { formatCents } from "@/lib/money";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/**
 * Prominent dashboard card for the household's main account (where salary
 * lands). Renders a "mark one" prompt when no account is flagged primary.
 */
export function PrimaryAccountCard({
  account,
  currency,
  canEdit,
  dict,
}: {
  account: ({ name: string; type: string; balanceCents: number } & CardAppearance) | null;
  currency: string;
  canEdit: boolean;
  dict: Dictionary;
}) {
  const t = dict.dashboard;

  if (!account) {
    if (!canEdit) return null;
    return (
      <Card className="h-full border-dashed">
        <CardContent className="flex h-full flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Star className="size-4" />
            {t.noMainAccount}
          </div>
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/accounts" />}>
            {t.markMainAccount}
            <ArrowRight className="size-4" />
          </Button>
        </CardContent>
      </Card>
    );
  }

  const card = (
    <PhysicalCard {...account} main amount={formatCents(account.balanceCents, currency)}
      balanceLabel={dict.accounts.dialog.balance}
      typeLabel={dict.accounts.types[account.type as keyof typeof dict.accounts.types]} />
  );
  return canEdit ? (
    <Link href="/accounts" className="block rounded-2xl focus-visible:outline-ring" aria-label={`${t.mainAccount} · ${account.name}`}>
      {card}
    </Link>
  ) : card;
}
