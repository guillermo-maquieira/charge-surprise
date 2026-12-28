import { buildPushPayload } from "@block65/webcrypto-web-push";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

export type PushContent = { title: string; body: string; url: string; tag: string };
export type PushStatus = "sent" | "not_configured" | "no_subscriptions" | "failed";

type Vapid = { publicKey: string; privateKey: string; subject: string };

/** Reads the VAPID keys inside a request; null when they have not been added yet. */
export function readVapid(fallbackEmail: string | undefined): Vapid | null {
  const publicKey = process.env["VAPID_PUBLIC_KEY"]?.trim();
  const privateKey = process.env["VAPID_PRIVATE_KEY"]?.trim();
  if (!publicKey || !privateKey) return null;
  const subject =
    process.env["VAPID_SUBJECT"]?.trim() ||
    (fallbackEmail ? `mailto:${fallbackEmail}` : "mailto:push@example.com");
  return { publicKey, privateKey, subject };
}

/** Sends one notification to every browser the user enabled, and forgets expired ones. */
export async function pushToUser(
  supabase: SupabaseClient<Database>,
  userId: string,
  email: string | undefined,
  content: PushContent,
): Promise<{ status: PushStatus; sent: number }> {
  const vapid = readVapid(email);
  if (!vapid) return { status: "not_configured", sent: 0 };

  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error("Could not load notification subscriptions");
  if (!subscriptions.length) return { status: "no_subscriptions", sent: 0 };

  let sent = 0;
  const expired: string[] = [];
  // One at a time: the server allows only a few outgoing requests at once.
  for (const subscription of subscriptions) {
    if (!subscription.endpoint.startsWith("https://")) {
      expired.push(subscription.id);
      continue;
    }
    try {
      const payload = await buildPushPayload(
        { data: content, options: { ttl: 3600, urgency: "high" } },
        {
          endpoint: subscription.endpoint,
          expirationTime: null,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        vapid,
      );
      const response = await fetch(subscription.endpoint, payload);
      if (response.ok) sent += 1;
      else if (response.status === 404 || response.status === 410) expired.push(subscription.id);
      else console.error(`Push service answered ${response.status}`, await response.text());
    } catch (cause) {
      console.error("Push delivery failed", cause);
    }
  }

  if (expired.length) {
    await supabase.from("push_subscriptions").delete().in("id", expired);
  }
  return { status: sent > 0 ? "sent" : "failed", sent };
}
