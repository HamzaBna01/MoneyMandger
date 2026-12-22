"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDict } from "@/components/i18n-provider";
import { fmt } from "@/lib/i18n/interpolate";
import type { AuthFormState } from "@/app/(auth)/actions";

type CodeAction = (prev: AuthFormState, data: FormData) => Promise<AuthFormState>;

export function EmailCodeForm({ email, challenge, onChange, onVerify, onResend }: {
  email: string;
  challenge?: string;
  onChange: () => void;
  onVerify: CodeAction;
  onResend: CodeAction;
}) {
  const t = useDict().auth;
  const [state, submit, pending] = useActionState<AuthFormState, FormData>(async (prev, data) => {
    if (data.has("resend")) {
      const next = await onResend({}, data);
      return { ...next, challenge: next.challenge ?? prev.challenge };
    }
    if (prev.challenge) data.set("challenge", prev.challenge);
    const next = await onVerify({}, data);
    return { ...next, challenge: prev.challenge };
  }, { challenge });
  const [seconds, setSeconds] = useState(60);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return (
    <div className="space-y-5">
      <div className="space-y-2 text-center">
        <MailCheck className="mx-auto size-8 text-primary" aria-hidden />
        <h1 className="text-2xl font-semibold">{t.checkInbox}</h1>
        <p role="status" className="text-sm leading-6 break-words text-muted-foreground">
          {fmt(challenge ? t.signupEmailSent : t.resetEmailSent, { email })}
        </p>
      </div>
      <form action={submit} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        <Label htmlFor="code">{t.codeLabel}</Label>
        <Input id="code" name="code" type="text" autoComplete="one-time-code" dir="ltr"
          inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoFocus
          placeholder="000000" className="h-14 rounded-xl text-center font-mono text-2xl tracking-[0.4em] md:text-2xl" />
        {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl">
          {pending && <Loader2 className="size-4 animate-spin" />}
          {challenge ? t.verifyAndCreate : t.verifyCode}
        </Button>
      </form>
      {state.email && !state.error && (
        <p role="status" className="text-center text-sm text-primary">{t.codeResent}</p>
      )}
      <form action={submit} onSubmit={() => setSeconds(60)} className="flex flex-wrap justify-between gap-2">
        <input type="hidden" name="resend" value="1" />
        <input type="hidden" name="email" value={email} />
        <Button type="button" variant="link" onClick={onChange} disabled={pending} className="px-0">{t.changeEmail}</Button>
        <Button type="submit" variant="link" disabled={seconds > 0 || pending} className="px-0">
          {t.resendCode} {seconds > 0 && <span className="tabular-nums">({seconds})</span>}
        </Button>
      </form>
    </div>
  );
}
