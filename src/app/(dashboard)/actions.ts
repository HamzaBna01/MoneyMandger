"use server";

import { auth, signOut } from "@/lib/auth";
import { forgetDevice } from "@/lib/push-devices";
import { clearLocaleCookie } from "@/lib/i18n/actions";

export async function logoutAction() {
  // Clear the locale cookie so the next account on this browser starts from
  // their own saved language rather than inheriting this one.
  const session = await auth();
  if (session?.user.id) await forgetDevice(session.user.id);
  await clearLocaleCookie();
  await signOut({ redirectTo: "/login" });
}
