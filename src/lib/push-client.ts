import { supabase } from "@/integrations/supabase/client";

const WORKER_URL = "/push-sw.js";

export type PushSupport =
  | { ok: true }
  | { ok: false; reason: "unsupported" | "embedded" | "ios-install" | "blocked" };

/** Whether this browser can receive push right now, and why not. Browser only. */
export function getPushSupport(): PushSupport {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true);
  if (isIos && !standalone) return { ok: false, reason: "ios-install" };
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return { ok: false, reason: "unsupported" };
  }
  if (window.self !== window.top) return { ok: false, reason: "embedded" };
  if (Notification.permission === "denied") return { ok: false, reason: "blocked" };
  return { ok: true };
}

async function currentSubscription() {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration(WORKER_URL);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function isPushEnabled(): Promise<boolean> {
  if (!("Notification" in window) || Notification.permission !== "granted") return false;
  return (await currentSubscription()) !== null;
}

function keyToBytes(base64Url: string) {
  const base64 = (base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Asks permission, subscribes this browser and stores the subscription for the user. */
export async function enablePush(publicKey: string, userId: string): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notifications are blocked. Allow them in your browser settings and try again.");
  }
  await navigator.serviceWorker.register(WORKER_URL);
  const registration = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) };
  let subscription: PushSubscription;
  try {
    subscription = await registration.pushManager.subscribe(options);
  } catch {
    // An older subscription made with different keys blocks a new one: replace it.
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    subscription = await registration.pushManager.subscribe(options);
  }
  const json = subscription.toJSON();
  const p256dh = json.keys?.["p256dh"];
  const auth = json.keys?.["auth"];
  if (!json.endpoint || !p256dh || !auth) throw new Error("This browser returned an incomplete subscription.");

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: json.endpoint,
      p256dh,
      auth,
      user_agent: navigator.userAgent.slice(0, 300),
    },
    { onConflict: "user_id,endpoint" },
  );
  if (error) throw new Error("Could not save this device for notifications.");
}

/** Stops push on this browser and removes its stored subscription. */
export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await supabase.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
  await subscription.unsubscribe();
}
