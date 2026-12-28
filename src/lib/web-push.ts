import { sendNotification, type PushSubscription } from "web-push";
import { z } from "zod";

// Never let subscription input turn the delivery job into an arbitrary HTTP client.
export const subscriptionSchema = z.object({
  endpoint: z.string().max(2048).refine(value => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return false;
    return ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com",
      "push.services.mozilla.com"].includes(url.hostname)
      || url.hostname.endsWith(".notify.windows.com");
  }),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}$/),
    auth: z.string().regex(/^[\w-]{22}$/),
  }),
});

export function pushConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject || !process.env.CRON_SECRET?.trim()) return null;
  return { publicKey, privateKey, subject };
}

export async function sendPush(subscription: PushSubscription, payload: string) {
  const vapidDetails = pushConfig();
  if (!vapidDetails) throw new Error("Web Push is not configured");
  try {
    await sendNotification(subscriptionSchema.parse(subscription), payload, {
      vapidDetails, TTL: 12 * 3600, urgency: "normal", timeout: 8000,
    });
    return "sent";
  } catch (error) {
    const code = (error as { statusCode?: number } | null)?.statusCode;
    if (code === 404 || code === 410) return "expired";
    throw error;
  }
}
