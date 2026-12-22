"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { useDict } from "@/components/i18n-provider";
import type { AuthFormState } from "@/app/(auth)/actions";
import { resetPasswordAction } from "@/app/(auth)/actions";

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="h-12 w-full rounded-xl" disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      {label}
    </Button>
  );
}

export function ResetPasswordForm() {
  const [state, formAction] = useActionState<AuthFormState, FormData>(
    resetPasswordAction,
    {}
  );
  const t = useDict().auth;

  return (
    <div className="w-full max-w-md space-y-6 rounded-3xl border bg-popover p-6 shadow-xl sm:p-9">
      <div className="flex flex-col items-center gap-3 text-center">
        <Logo className="scale-110" />
        <div>
          <h1 className="text-xl font-semibold">{t.resetTitle}</h1>
          <p className="text-sm text-muted-foreground">{t.resetSubtitle}</p>
        </div>
      </div>

      <form action={formAction} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="newPassword">{t.newPassword}</Label>
          <Input
            id="newPassword"
            name="newPassword"
            type="password"
            placeholder="••••••••"
            className="h-12 rounded-xl"
            minLength={6}
            maxLength={200}
            autoComplete="new-password"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">{t.confirmPassword}</Label>
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            placeholder="••••••••"
            className="h-12 rounded-xl"
            minLength={6}
            maxLength={200}
            autoComplete="new-password"
            required
          />
        </div>

        {state.error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {state.error}
            {state.error === t.resetInvalid && (
              <Link href="/forgot-password" className="mt-2 block underline">{t.sendCode}</Link>
            )}
          </p>
        )}

        <SubmitButton label={t.saveNewPassword} />
      </form>

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t.backToLogin}
        </Link>
      </p>
    </div>
  );
}
