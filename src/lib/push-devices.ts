import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const deviceCookie = "barakah-push";

export async function currentDevice(userId: string, householdId: string) {
  const id = (await cookies()).get(deviceCookie)?.value;
  if (!id) return null;
  return prisma.pushDevice.findFirst({
    where: { id, membership: { userId, householdId } },
    select: { id: true, reminderDays: true, endpointHash: true, authVersion: true },
  });
}

export async function forgetDevice(userId: string) {
  const jar = await cookies();
  const id = jar.get(deviceCookie)?.value;
  if (id) {
    await prisma.pushDevice.deleteMany({ where: { id, membership: { userId } } });
    jar.delete(deviceCookie);
  }
}
