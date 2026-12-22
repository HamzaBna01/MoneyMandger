"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { useDict } from "@/components/i18n-provider";
import { fmt } from "@/lib/i18n/interpolate";
import { requestPasswordResetAction, verifyPasswordCodeAction } from "@/app/(auth)/actions";

function CodeForm({ email, onChange }: { email: string; onChange: () => void }) {
  const t = useDict().auth;
  const [state, verify, verifying] = useActionState(verifyPasswordCodeAction, {});
  const [resendState, resend, sending] = useActionState(requestPasswordResetAction, {});
  const [seconds, setSeconds] = useState(60);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return (
    <>
      <div className="space-y-2 text-center">
        <MailCheck className="mx-auto size-8 text-primary" aria-hidden />
        <h1 className="text-2xl font-semibold">{t.checkInbox}</h1>
        <p role="status" className="text-sm leading-6 break-words text-muted-foreground">
          {fmt(t.resetEmailSent, { email })}
        </p>
      </div>
      <form action={verify} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        <Label htmlFor="code">{t.codeLabel}</Label>
        <Input id="code" name="code" type="text" autoComplete="one-time-code" dir="ltr"
          inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoFocus
          placeholder="000000" className="h-14 rounded-xl text-center font-mono text-2xl tracking-[0.4em] md:text-2xl" />
        {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        <Button type="submit" disabled={verifying || sending} className="h-12 w-full rounded-xl">
          {verifying && <Loader2 className="size-4 animate-spin" />}
          {t.verifyCode}
        </Button>
      </form>
      <form action={resend} onSubmit={() => setSeconds(60)} className="flex flex-wrap justify-between gap-2">
        <input type="hidden" name="email" value={email} />
        <Button type="button" variant="link" onClick={onChange} className="px-0">{t.changeEmail}</Button>
        <Button type="submit" variant="link" disabled={seconds > 0 || sending || verifying} className="px-0">
          {t.resendCode} {seconds > 0 && <span className="tabular-nums">({seconds})</span>}
        </Button>
        {resendState.error && <p role="alert" className="text-sm text-destructive">{resendState.error}</p>}
      </form>
    </>
  );
}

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
        <CodeForm email={state.email} onChange={() => setEditing(true)} />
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
