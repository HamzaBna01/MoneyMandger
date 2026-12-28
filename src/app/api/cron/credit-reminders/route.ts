import { pushConfig } from "@/lib/web-push";
import { runCreditReminders } from "@/lib/reminder-delivery";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret?.trim() || request.headers.get("authorization") !== "Bearer " + secret) {
    return new Response(null, { status: 401 });
  }
  if (!pushConfig()) return new Response(null, { status: 503 });

  const result = await runCreditReminders();
  return Response.json(result, { status: result.failed ? 503 : 200 });
}
