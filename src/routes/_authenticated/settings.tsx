import { useEffect, useState } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  disablePush,
  enablePush,
  getPushSupport,
  isPushEnabled,
  type PushSupport,
} from "@/lib/push-client";
import { getPushConfig, sendTestPush } from "@/lib/push.functions";

const pushConfigQuery = { queryKey: ["push-config"], queryFn: () => getPushConfig() };

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Unexpected Charge Tracker" },
      { name: "description", content: "Turn on push notifications for unexpected charges." },
      { property: "og:title", content: "Settings — Unexpected Charge Tracker" },
      { property: "og:description", content: "Turn on push notifications for unexpected charges." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pushConfigQuery),
  component: Settings,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="text-sm text-destructive">
      Settings could not load. {error instanceof Error ? error.message : ""}
    </p>
  ),
  notFoundComponent: () => <p>Page not found.</p>,
});

const SUPPORT_NOTES: Record<Exclude<PushSupport, { ok: true }>["reason"], string> = {
  unsupported: "This browser does not support push notifications.",
  embedded: "Notifications cannot be turned on inside the editor preview. Open the app in its own tab.",
  "ios-install":
    "On iPhone and iPad, first add the app to your Home Screen (Share → Add to Home Screen), then open it from there.",
  blocked: "Notifications are blocked for this site. Allow them in your browser's site settings, then reload.",
};

function Settings() {
  const { user } = Route.useRouteContext();
  const { data: config } = useSuspenseQuery(pushConfigQuery);
  const sendTest = useServerFn(sendTestPush);
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setSupport(getPushSupport());
    void isPushEnabled().then(setEnabled);
  }, []);

  const enable = useMutation({
    mutationFn: async () => {
      if (!config.publicKey) throw new Error("Push keys are not set up yet.");
      await enablePush(config.publicKey, user.id);
    },
    onSuccess: () => {
      setEnabled(true);
      toast.success("Notifications are on for this device");
    },
    onError: (error) => {
      setSupport(getPushSupport());
      toast.error(error.message);
    },
  });

  const disable = useMutation({
    mutationFn: disablePush,
    onSuccess: () => {
      setEnabled(false);
      toast.success("Notifications are off for this device");
    },
    onError: () => toast.error("Could not turn notifications off"),
  });

  const test = useMutation({
    mutationFn: () => sendTest(),
    onSuccess: (result) => {
      if (result.status === "sent") toast.success("Test notification sent");
      else if (result.status === "no_subscriptions") toast.error("Enable notifications on this device first");
      else if (result.status === "not_configured") toast.error("Push keys are not set up yet");
      else toast.error("The test notification could not be delivered");
    },
    onError: () => toast.error("The test notification could not be sent"),
  });

  const canEnable = config.configured && support?.ok === true;

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-3xl font-semibold">Settings</h1>

      <section className="rounded-lg border bg-card p-6 shadow-sheet" aria-labelledby="push-heading">
        <h2 id="push-heading" className="font-display text-xl font-semibold">
          Push notifications
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Get an alert on this device when a charge is flagged. Tapping it opens that charge.
        </p>
        <p className="mt-3 text-sm font-medium" data-testid="push-status">
          {enabled ? "On for this device" : "Off for this device"}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {enabled ? (
            <Button variant="outline" disabled={disable.isPending} onClick={() => disable.mutate()}>
              <BellOff /> Turn off on this device
            </Button>
          ) : (
            <Button disabled={!canEnable || enable.isPending} onClick={() => enable.mutate()}>
              <Bell /> {enable.isPending ? "Enabling…" : "Enable notifications"}
            </Button>
          )}
          <Button
            variant="outline"
            disabled={!config.configured || !enabled || test.isPending}
            onClick={() => test.mutate()}
          >
            <Send /> {test.isPending ? "Sending…" : "Send test notification"}
          </Button>
        </div>

        {support && !support.ok ? (
          <p className="mt-4 rounded-md bg-muted p-3 text-sm">{SUPPORT_NOTES[support.reason]}</p>
        ) : null}

        {!config.configured ? (
          <div className="mt-4 rounded-md border border-alert/40 bg-alert-soft p-4 text-sm" role="note">
            <p className="font-semibold text-alert-ink">Push keys are not set up yet</p>
            <p className="mt-1">The rest of the app works without them. To turn notifications on:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Generate a key pair on your computer:{" "}
                <code className="rounded bg-card px-1 font-mono text-xs">npx web-push generate-vapid-keys</code>
              </li>
              <li>
                Add two secrets to the project:{" "}
                <code className="rounded bg-card px-1 font-mono text-xs">VAPID_PUBLIC_KEY</code> and{" "}
                <code className="rounded bg-card px-1 font-mono text-xs">VAPID_PRIVATE_KEY</code>.
              </li>
              <li>
                Optional: <code className="rounded bg-card px-1 font-mono text-xs">VAPID_SUBJECT</code>, a
                contact such as <span className="font-mono text-xs">mailto:you@yourdomain.com</span>.
              </li>
              <li>Reload this page, then choose Enable notifications.</li>
            </ol>
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border bg-card p-6 shadow-sheet" aria-labelledby="account-heading">
        <h2 id="account-heading" className="font-display text-xl font-semibold">
          Account
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Signed in as {user.email}</p>
      </section>
    </div>
  );
}
