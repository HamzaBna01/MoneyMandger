"use server";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { reminderOptions } from "@/lib/credit-reminders";
import { prisma } from "@/lib/prisma";
import { deviceCookie, forgetDevice } from "@/lib/push-devices";
import { requireHousehold, requireSession } from "@/lib/session";
import { pushConfig, subscriptionSchema } from "@/lib/web-push";

export async function enablePush(days: number, subscription: PushSubscriptionJSON) {
  const { householdId, userId } = await requireHousehold();
  const { user } = await requireSession();
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!pushConfig() || !parsed.success || !reminderOptions.some(d => d === days)) return false;

  const { endpoint, keys } = parsed.data;
  const endpointHash = createHash("sha256").update(endpoint).digest("hex");
  const jar = await cookies();
  const previous = jar.get(deviceCookie)?.value;
  const { id: membershipId } = await prisma.membership.findUniqueOrThrow({
    where: { householdId_userId: { householdId, userId } }, select: { id: true },
  });
  const data = { membershipId, reminderDays: days, authVersion: user.authVersion, ...keys };
  const device = await prisma.$transaction(async tx => {
    // A browser profile can only receive this subscription for one member.
    await tx.pushDevice.deleteMany({
      where: { OR: [
        { endpointHash, membershipId: { not: membershipId } },
        ...(previous ? [{ id: previous, membershipId, endpointHash: { not: endpointHash } }] : []),
      ] },
    });
    return tx.pushDevice.upsert({
      where: { endpointHash },
      create: { endpointHash, endpoint, ...data },
      update: data,
      select: { id: true },
    });
  });
  jar.set(deviceCookie, device.id, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 31536000,
  });
  revalidatePath("/credits");
  return true;
}

export async function disablePush() {
  const { userId } = await requireHousehold();
  await forgetDevice(userId);
  revalidatePath("/credits");
}
