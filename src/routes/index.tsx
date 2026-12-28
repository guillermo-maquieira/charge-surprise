import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BellRing, Flag, ListChecks } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Unexpected Charge Tracker — catch charges that cost more than expected" },
      {
        name: "description",
        content:
          "Log what you pay for, set the amount you expect, and get flagged the moment a charge comes in more than 10% higher.",
      },
      { property: "og:title", content: "Unexpected Charge Tracker" },
      {
        property: "og:description",
        content: "Get flagged the moment a charge comes in more than 10% above what you expected.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const POINTS = [
  { icon: ListChecks, text: "List each service and the amount you expect it to charge." },
  { icon: Flag, text: "Any charge more than 10% over is flagged, with the difference." },
  { icon: BellRing, text: "Get a push notification and tap it to open the charge." },
];

function Index() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4">
        <span className="flex min-w-0 items-center gap-2 font-display text-lg font-semibold">
          <img src="/favicon.svg" alt="" className="size-7 shrink-0" />
          <span className="truncate">Unexpected Charge Tracker</span>
        </span>
        <Button asChild variant="outline" size="sm">
          {signedIn ? <Link to="/dashboard">Open dashboard</Link> : <Link to="/auth">Sign in</Link>}
        </Button>
      </header>

      <main className="mx-auto grid max-w-4xl gap-10 px-4 pb-16 pt-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-center md:pt-20">
        <div>
          <h1 className="font-display text-4xl font-semibold leading-tight md:text-5xl">
            Know the moment a charge costs more than it should.
          </h1>
          <ul className="mt-6 grid gap-3">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 text-muted-foreground">
                <Icon className="mt-0.5 size-5 text-primary" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <Button asChild size="lg" className="mt-8">
            {signedIn ? <Link to="/dashboard">Open dashboard</Link> : <Link to="/auth">Get started</Link>}
          </Button>
        </div>

        <div className="rounded-lg border border-alert/40 bg-alert-soft p-6 shadow-sheet" aria-label="Example alert">
          <p className="text-xs font-semibold uppercase tracking-wider text-alert-ink">Unexpected charge</p>
          <p className="mt-3 font-mono text-5xl font-semibold text-alert-ink">$29</p>
          <p className="mt-3 text-sm">
            Unexpected charge at Lovable — $29 is 45% above your $20 expected amount.
          </p>
        </div>
      </main>
    </div>
  );
}
