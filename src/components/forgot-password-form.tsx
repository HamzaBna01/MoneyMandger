"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { useDict } from "@/components/i18n-provider";
import { EmailCodeForm } from "./email-code-form";
import { requestPasswordResetAction, verifyPasswordCodeAction } from "@/app/(auth)/actions";

export function ForgotPasswordForm() {
  const [editing, setEditing] = useState(false);
  const [state, request, pending] = useActionState(async (prev: { email?: string; error?: string }, form: FormData) => {
    const result = await requestPasswordResetAction(prev, form);
    setEditing(false);
    return result;
  }, {});
  const t = useDict().auth;

  return (
    <div className="w-full max-w-md space-y-6 rounded-3xl border bg-popover p-6 shadow-xl sm:p-9">
      <div className="flex justify-center"><Logo /></div>
      {state.email && !editing ? (
        <EmailCodeForm email={state.email} onChange={() => setEditing(true)}
          onVerify={verifyPasswordCodeAction} onResend={requestPasswordResetAction} />
      ) : (
        <form action={request} className="space-y-5">
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-semibold">{t.forgotTitle}</h1>
            <p className="text-sm leading-6 text-muted-foreground">{t.forgotSubtitle}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">{t.email}</Label>
            <Input id="email" name="email" type="email" defaultValue={state.email}
              placeholder={t.emailPlaceholder} autoComplete="email" className="h-12 rounded-xl" required />
          </div>
          {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
          <Button type="submit" className="h-12 w-full rounded-xl" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {t.sendCode}
          </Button>
        </form>
      )}
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-primary hover:underline">{t.backToLogin}</Link>
      </p>
    </div>
  );
}
