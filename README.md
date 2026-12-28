# Unexpected Charge Tracker

Log what you pay for, set the amount you expect, and get flagged when a charge comes in more
than 10% higher. Flagged charges can also arrive as a push notification; tapping it opens the charge.

Built with React, Vite (TanStack Start), Tailwind CSS and Lovable Cloud (database, sign-in,
row-level security so each person sees only their own data).

## How push works

- Free Web Push with VAPID keys. No OneSignal or other paid provider.
- `public/push-sw.js` shows the notification and opens the charge when it is tapped.
- Each browser's subscription is stored in the `push_subscriptions` table.
- The "send-push" function is `sendChargePush` in `src/lib/push.functions.ts`. It runs on the
  server, checks that the signed-in user owns the charge, then sends:
  `Unexpected charge at Lovable — $29 is 45% above your $20 expected amount.`
- Without keys the app keeps working and Settings shows these setup steps.

## VAPID key setup

1. Generate a key pair once, on any computer with Node.js:

   ```sh
   npx web-push generate-vapid-keys
   ```

2. Add these as project secrets (in Lovable: Project Settings → Secrets):

   | Secret | Value |
   | --- | --- |
   | `VAPID_PUBLIC_KEY` | the "Public Key" line |
   | `VAPID_PRIVATE_KEY` | the "Private Key" line. Keep it private; never commit it |
   | `VAPID_SUBJECT` (optional) | a contact, e.g. `mailto:you@yourdomain.com`. Defaults to the signed-in user's email |

3. Reload the app, open **Settings**, choose **Enable notifications**, then **Send test notification**.

The preview picks up new secrets right away; the published app gets them at the next publish.
If you ever replace the keys, each device has to choose Enable notifications again.

## Testing on a phone

Push needs HTTPS and a real browser tab, so use the published URL (or the preview URL opened
in its own tab), not the preview embedded in the editor.

**Android (Chrome)**
1. Open the app URL in Chrome and sign in.
2. Settings → Enable notifications → Allow.
3. Send test notification. It appears in the notification shade even with the tab closed.

**iPhone / iPad (iOS 16.4 or later)**
1. Open the app URL in Safari.
2. Share → **Add to Home Screen**. iOS only allows web push for apps opened from the Home Screen.
3. Open the app from the Home Screen icon, sign in, then Settings → Enable notifications → Allow.
4. Send test notification.

**End-to-end check**
1. Services → add "Lovable" with $20 expected.
2. Dashboard → Log charge → Lovable, $29.
3. The charge is flagged (+$9, 45% over) and a push arrives. Tap it: the app opens on that charge.

Not arriving? Check that notifications are allowed for the site/app in the phone's settings,
that Focus / Do Not Disturb is off, and that Settings in the app says "On for this device".

## Development

```sh
bun install
bun run dev
bun run test
```
