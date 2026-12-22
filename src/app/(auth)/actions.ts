"use server";

import { AuthError } from "next-auth";
import { finishSignup, sendSignupCode } from "@/lib/signup-service";
import { emailCodesConfigured } from "@/lib/email-code";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/lib/auth";
import { signupSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } from "@/lib/validations";
import { googleEnabled } from "@/lib/auth-users";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { setLocaleCookie } from "@/lib/i18n/actions";
import { isLocale } from "@/lib/i18n/config";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireHousehold } from "@/lib/session";
import { RESET_COOKIE, RESET_TOKEN_TTL_MS } from "@/lib/password-reset";
import { redeemResetGrant, sendResetCode, verifyResetCode } from "@/lib/reset-service";

export interface AuthFormState {
  error?: string;
  email?: string;
  challenge?: string;
}

export async function googleSignInAction() {
  if (!googleEnabled) redirect("/login?error=Google");
  (await cookies()).delete("barakah-link-google");
  await signIn("google", { redirectTo: "/" });
}

export async function connectGoogleAction() {
  const { userId } = await requireHousehold();
  if (!googleEnabled) redirect("/settings?google=error");
  (await cookies()).set("barakah-link-google", userId, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 600,
  });
  await signIn("google", { redirectTo: "/settings" });
}

export async function loginAction(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const dict = await getDictionary(await getLocale());
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? dict.auth.invalidInput };
  }

  // Apply this account's saved language for the session that's about to start.
  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { locale: true },
  });
  if (user && isLocale(user.locale)) {
    await setLocaleCookie(user.locale);
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: dict.auth.invalidCredentials };
    }
    throw err; // re-throw redirect
  }
  return {};
}

export async function requestSignupCodeAction(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const locale = await getLocale();
  const { auth: t } = await getDictionary(locale);
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: t.invalidInput };
  const source = process.env.VERCEL
    ? (await headers()).get("x-vercel-forwarded-for")?.split(",")[0].trim()
    : undefined;
  const result = await sendSignupCode(parsed.data.email, locale, source);
  if (result.error) return { error: t[result.error] };
  return { email: parsed.data.email, challenge: result.challenge };
}

export async function signupAction(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? dict.auth.invalidInput };
  }
  const challenge = formData.get("challenge");
  const code = formData.get("code");
  if (typeof challenge !== "string" || typeof code !== "string") {
    return { error: dict.auth.invalidCode };
  }
  const error = await finishSignup({ ...parsed.data, locale }, challenge, code.trim());
  if (error) return { error: dict.auth[error] };

  const { email, password } = parsed.data;
  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: dict.auth.accountCreated };
    }
    throw err;
  }
  return {};
}

export async function requestPasswordResetAction(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const { auth: t } = await getDictionary(await getLocale());
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: t.invalidInput };
  if (!emailCodesConfigured()) return { error: t.resetUnavailable };
  const { email } = parsed.data;

  // Keep delivery time and account existence out of the public response.
  after(async () => {
    try {
      await sendResetCode(email);
    } catch {
      console.error("Barakah could not issue a password reset code.");
    }
  });
  return { email };
}

export async function verifyPasswordCodeAction(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const { auth: t } = await getDictionary(await getLocale());
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  const code = formData.get("code");
  if (!parsed.success || typeof code !== "string") return { error: t.invalidCode };
  const grant = await verifyResetCode(parsed.data.email, code.trim());
  if (!grant) return { error: t.invalidCode };

  (await cookies()).set(RESET_COOKIE, grant, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", path: "/reset-password", maxAge: RESET_TOKEN_TTL_MS / 1000,
  });
  redirect("/reset-password");
}

export async function resetPasswordAction(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const { auth: t } = await getDictionary(await getLocale());
  const jar = await cookies();
  const token = jar.get(RESET_COOKIE)?.value;
  if (!token) return { error: t.resetInvalid };

  const parsed = resetPasswordSchema.safeParse({
    token,
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? t.invalidInput };
  }

  const changed = await redeemResetGrant(token, parsed.data.newPassword);
  jar.delete({ name: RESET_COOKIE, path: "/reset-password" });
  if (!changed) return { error: t.resetInvalid };
  redirect("/login?reset=success");
}
