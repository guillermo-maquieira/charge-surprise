import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { format } from "date-fns";

import { ChargeItem } from "@/components/ChargeItem";
import { LogChargeDialog } from "@/components/LogChargeDialog";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/charges";
import {
  flaggedChargesQuery,
  monthTotalQuery,
  recentChargesQuery,
  servicesQuery,
} from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Unexpected Charge Tracker" },
      { name: "description", content: "This month's total, flagged charges and recent charges." },
      { property: "og:title", content: "Dashboard — Unexpected Charge Tracker" },
      { property: "og:description", content: "This month's total, flagged charges and recent charges." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    const now = new Date();
    await Promise.all([
      context.queryClient.ensureQueryData(servicesQuery),
      context.queryClient.ensureQueryData(recentChargesQuery),
      context.queryClient.ensureQueryData(flaggedChargesQuery),
      context.queryClient.ensureQueryData(monthTotalQuery(now)),
    ]);
  },
  component: Dashboard,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="text-sm text-destructive">
      The dashboard could not load. {error instanceof Error ? error.message : ""}
    </p>
  ),
  notFoundComponent: () => <p>Page not found.</p>,
});

function Dashboard() {
  const now = new Date();
  const { data: services } = useSuspenseQuery(servicesQuery);
  const { data: recent } = useSuspenseQuery(recentChargesQuery);
  const { data: flagged } = useSuspenseQuery(flaggedChargesQuery);
  const { data: monthTotal } = useSuspenseQuery(monthTotalQuery(now));

  return (
    <div className="grid gap-8">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{format(now, "MMMM yyyy")}</p>
          <h1 className="truncate font-display text-3xl font-semibold">Dashboard</h1>
        </div>
        <LogChargeDialog services={services} />
      </div>

      <section className="grid gap-4 sm:grid-cols-2" aria-label="Summary">
        <div className="rounded-lg border bg-card p-5 shadow-sheet">
          <p className="text-sm text-muted-foreground">Total this month</p>
          <p className="mt-1 font-mono text-4xl font-semibold" data-testid="month-total">
            {formatMoney(monthTotal)}
          </p>
        </div>
        <div
          className={`rounded-lg border p-5 shadow-sheet ${flagged.total > 0 ? "border-alert/40 bg-alert-soft" : "bg-card"}`}
        >
          <p className="text-sm text-muted-foreground">Flagged, not reviewed</p>
          <p
            className={`mt-1 font-mono text-4xl font-semibold ${flagged.total > 0 ? "text-alert-ink" : ""}`}
            data-testid="flagged-count"
          >
            {flagged.total}
          </p>
        </div>
      </section>

      {services.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="font-display text-xl">Start by adding a service</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tell the tracker what you pay for and how much you expect each charge to be.
          </p>
          <Button asChild className="mt-4">
            <Link to="/services">Add a service</Link>
          </Button>
        </div>
      ) : null}

      <section aria-labelledby="flagged-heading">
        <h2 id="flagged-heading" className="font-display text-xl font-semibold">
          Flagged charges
        </h2>
        {flagged.rows.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing to review. Charges more than 10% above the expected amount show up here.
          </p>
        ) : (
          <ul className="mt-1 divide-y">
            {flagged.rows.map((charge) => (
              <ChargeItem key={charge.id} charge={charge} actions />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="font-display text-xl font-semibold">
          Recent charges
        </h2>
        {recent.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No charges logged yet.</p>
        ) : (
          <ul className="mt-1 divide-y">
            {recent.map((charge) => (
              <ChargeItem key={charge.id} charge={charge} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
