import { Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { Check, Trash2 } from "lucide-react";

import { ServiceLogo } from "@/components/ServiceLogo";
import { Button } from "@/components/ui/button";
import { useChargeActions } from "@/hooks/use-charge-actions";
import { formatMoney, overage } from "@/lib/charges";
import type { ChargeRow } from "@/lib/queries";

export function OverageText({ amount, expected }: { amount: number; expected: number }) {
  const { difference, percent } = overage(amount, expected);
  return (
    <span className="font-mono text-xs font-medium text-alert-ink">
      +{formatMoney(difference)}
      {percent !== null ? ` (${percent}%)` : ""} over {formatMoney(expected)} expected
    </span>
  );
}

/** One charge in a list. With actions, shows Mark reviewed and Delete. */
export function ChargeItem({ charge, actions = false }: { charge: ChargeRow; actions?: boolean }) {
  const { review, remove } = useChargeActions();
  const name = charge.service?.name ?? "Deleted service";

  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3">
      <ServiceLogo
        name={name}
        category={charge.service?.category ?? "Other"}
        logoUrl={charge.service?.logo_url ?? null}
      />
      <div className="min-w-0">
        <Link
          to="/charges/$chargeId"
          params={{ chargeId: charge.id }}
          className="block truncate font-medium underline-offset-4 hover:underline"
        >
          {name}
        </Link>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{format(parseISO(charge.charged_on), "MMM d, yyyy")}</span>
          {charge.flagged ? (
            <OverageText amount={charge.amount} expected={charge.expected_amount} />
          ) : null}
          {charge.flagged && charge.reviewed ? <span>· Reviewed</span> : null}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span
          className={`font-mono text-sm font-semibold ${charge.flagged && !charge.reviewed ? "text-alert-ink" : ""}`}
        >
          {formatMoney(charge.amount)}
        </span>
        {actions ? (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={review.isPending}
              onClick={() => review.mutate(charge.id)}
            >
              <Check /> <span className="hidden sm:inline">Mark reviewed</span>
              <span className="sr-only sm:hidden">Mark reviewed</span>
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Delete ${name} charge`}
              disabled={remove.isPending}
              onClick={() => remove.mutate(charge.id)}
            >
              <Trash2 />
            </Button>
          </>
        ) : null}
      </div>
    </li>
  );
}
