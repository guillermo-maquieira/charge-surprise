import { useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  notFound,
  useNavigate,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Check, Trash2 } from "lucide-react";

import { OverageText } from "@/components/ChargeItem";
import { ServiceLogo } from "@/components/ServiceLogo";
import { Button } from "@/components/ui/button";
import { useChargeActions } from "@/hooks/use-charge-actions";
import { formatMoney } from "@/lib/charges";
import { chargeQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/charges/$chargeId")({
  head: () => ({
    meta: [
      { title: "Charge — Unexpected Charge Tracker" },
      { name: "description", content: "Details of one logged charge." },
      { property: "og:title", content: "Charge — Unexpected Charge Tracker" },
      { property: "og:description", content: "Details of one logged charge." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, params }) => {
    const charge = await context.queryClient.ensureQueryData(chargeQuery(params.chargeId));
    if (!charge) throw notFound();
  },
  component: ChargeDetail,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="text-sm text-destructive">
      This charge could not load. {error instanceof Error ? error.message : ""}
    </p>
  ),
  notFoundComponent: MissingCharge,
});

function BackLink() {
  return (
    <Link
      to="/dashboard"
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" /> Dashboard
    </Link>
  );
}

function MissingCharge() {
  return (
    <div className="grid gap-4">
      <BackLink />
      <h1 className="font-display text-2xl font-semibold">Charge not found</h1>
      <p className="text-sm text-muted-foreground">It may have been deleted.</p>
    </div>
  );
}

function ChargeDetail() {
  const { chargeId } = Route.useParams();
  const navigate = useNavigate();
  const { data: charge } = useSuspenseQuery(chargeQuery(chargeId));
  const { review, remove } = useChargeActions(() => void navigate({ to: "/dashboard" }));

  if (!charge) return <MissingCharge />;
  const name = charge.service?.name ?? "Deleted service";
  const needsReview = charge.flagged && !charge.reviewed;

  return (
    <div className="grid gap-6">
      <BackLink />
      <article
        className={`rounded-lg border p-6 shadow-sheet ${needsReview ? "border-alert/40 bg-alert-soft" : "bg-card"}`}
      >
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
          <ServiceLogo
            name={name}
            category={charge.service?.category ?? "Other"}
            logoUrl={charge.service?.logo_url ?? null}
            className="size-12"
          />
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-semibold">{name}</h1>
            <p className="text-sm text-muted-foreground">
              {format(parseISO(charge.charged_on), "MMMM d, yyyy")}
            </p>
          </div>
        </div>

        <p className={`mt-6 font-mono text-5xl font-semibold ${needsReview ? "text-alert-ink" : ""}`}>
          {formatMoney(charge.amount)}
        </p>
        <p className="mt-2 text-sm">
          {charge.flagged ? (
            <OverageText amount={charge.amount} expected={charge.expected_amount} />
          ) : (
            <span className="text-muted-foreground">
              Within range of the {formatMoney(charge.expected_amount)} expected amount.
            </span>
          )}
        </p>
        <p className="mt-1 text-sm font-medium">
          {needsReview ? "Flagged — needs review" : charge.flagged ? "Flagged — reviewed" : "Not flagged"}
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {needsReview ? (
            <Button disabled={review.isPending} onClick={() => review.mutate(charge.id)}>
              <Check /> Mark reviewed
            </Button>
          ) : null}
          <Button variant="outline" disabled={remove.isPending} onClick={() => remove.mutate(charge.id)}>
            <Trash2 /> Delete charge
          </Button>
        </div>
      </article>
    </div>
  );
}
