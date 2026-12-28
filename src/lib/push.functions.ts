import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { unexpectedChargeMessage } from "@/lib/charges";
import { pushToUser, readVapid, type PushStatus } from "@/lib/push.server";

type SendResult = { status: PushStatus | "not_found" | "not_flagged"; sent: number };

const emailOf = (claims: { email?: unknown }) =>
  typeof claims.email === "string" ? claims.email : undefined;

/** Whether push keys are set up, plus the public key the browser subscribes with. */
export const getPushConfig = createServerFn({ method: "GET" }).handler(async () => {
  const vapid = readVapid(undefined);
  return { configured: vapid !== null, publicKey: vapid?.publicKey ?? null };
});

/** "send-push": notifies the signed-in user about one of their own flagged charges. */
export const sendChargePush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ chargeId: z.uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<SendResult> => {
    const { supabase, userId, claims } = context;
    // Ownership: the row must belong to the caller (row-level security enforces it too).
    const { data: charge, error } = await supabase
      .from("charges")
      .select("id, amount, expected_amount, flagged, service:services(name)")
      .eq("id", data.chargeId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error("Could not load the charge");
    if (!charge) return { status: "not_found", sent: 0 };
    if (!charge.flagged) return { status: "not_flagged", sent: 0 };

    return pushToUser(supabase, userId, emailOf(claims), {
      title: "Unexpected charge",
      body: unexpectedChargeMessage(
        charge.service?.name ?? "a service",
        charge.amount,
        charge.expected_amount,
      ),
      url: `/charges/${charge.id}`,
      tag: `charge-${charge.id}`,
    });
  });

export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SendResult> => {
    return pushToUser(context.supabase, context.userId, emailOf(context.claims), {
      title: "Test notification",
      body: "Push notifications are working on this device.",
      url: "/settings",
      tag: "test",
    });
  });
