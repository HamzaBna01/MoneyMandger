import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { RESET_COOKIE, hashResetToken, isResetTokenUsable } from "@/lib/password-reset";
import { prisma } from "@/lib/prisma";

export default async function ResetPasswordPage() {
  const grant = (await cookies()).get(RESET_COOKIE)?.value;
  if (!grant) redirect("/forgot-password");
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(grant) },
    select: { usedAt: true, expiresAt: true },
  });
  if (!row || !isResetTokenUsable(row)) redirect("/forgot-password");
  return <ResetPasswordForm />;
}
