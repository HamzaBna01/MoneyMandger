"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { PhysicalCard } from "@/components/physical-card";
import { useDict } from "@/components/i18n-provider";
import { GoogleButton } from "./google-button";
import { EmailCodeForm } from "./email-code-form";
import { googleSignInAction, requestSignupCodeAction } from "@/app/(auth)/actions";
import type { AuthFormState } from "@/app/(auth)/actions";

type Action = (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;

function BrandPanel() {
  const t = useDict().auth;
  return (
    <div className="relative isolate flex min-h-32 flex-col justify-between overflow-hidden bg-[radial-gradient(ellipse_at_90%_45%,var(--ink),var(--hero-start)_55%,var(--hero-end))] p-6 text-white lg:min-h-[580px] lg:p-10">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[repeating-radial-gradient(ellipse_at_85%_55%,transparent_0_17px,var(--etch)_18px,transparent_19px_25px)]" />
      <Logo className="[&_span:first-child]:bg-[var(--light)] [&_span:first-child]:text-[color:var(--hero-end)]" />
      <div aria-hidden dir="ltr" className="absolute right-3 top-10 w-[42%] max-w-56 rtl:right-auto rtl:left-3 lg:static lg:mx-auto lg:my-14 lg:w-[85%] lg:max-w-xs">
        <div className="relative [container-type:inline-size] [&_strong]:hidden [&>div>span]:rounded-[5cqw] [&>div>span]:text-[5.8cqw]">
          <div className="absolute inset-0 translate-x-[8%] -translate-y-[13%] rotate-12 shadow-2xl">
            <PhysicalCard name="" typeLabel="" balanceLabel="" amount="" cardDesign="Light Green" cardNetwork="None" />
          </div>
          <div className="relative -translate-x-[6%] -rotate-12 shadow-2xl">
            <PhysicalCard name="" typeLabel="" balanceLabel="" amount="••••   ••••   ••••" cardDesign="Signature Olive" cardNetwork="None" />
          </div>
        </div>
      </div>
      <p className="hidden max-w-sm text-balance text-3xl leading-tight font-semibold tracking-tight lg:block">
        {t.brandLine}
      </p>
    </div>
  );
}

export function AuthForm({ mode, action, googleEnabled, googleError, resetSuccess }: {
  mode: "login" | "signup";
  action: Action;
  googleEnabled: boolean;
  googleError?: "link" | "error";
  resetSuccess?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  // Keep credentials in this tab only until verification. Only the address is sent to request a code.
  const [details, setDetails] = useState<{ name: string; password: string } | null>(null);
  const requestCode: Action = async (_, form) => {
    const request = new FormData();
    request.set("email", String(form.get("email")));
    const result = await requestSignupCodeAction({}, request);
    if (result.challenge) {
      setDetails({ name: String(form.get("name")), password: String(form.get("password")) });
      setVisible(false);
    }
    return result;
  };
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    mode === "signup" ? requestCode : action, {}
  );
  const t = useDict().auth;
  const signup = mode === "signup";
  const field = "h-12 rounded-xl bg-background/60 ps-11 pe-3";
  const icon = "pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground";

  return (
    <main className="grid w-full max-w-lg overflow-hidden rounded-3xl border bg-popover shadow-[0_20px_70px_-32px_var(--shadow-tint)] lg:max-w-5xl lg:grid-cols-[0.95fr_1.05fr]">
      <BrandPanel />
      <section className="flex items-center px-5 py-7 sm:p-10 lg:p-12">
        <div className="mx-auto w-full min-w-0 max-w-sm">
          {signup && details && state.email && state.challenge ? (
            <EmailCodeForm
              email={state.email}
              challenge={state.challenge}
              onChange={() => setDetails(null)}
              onResend={requestSignupCodeAction}
              onVerify={async (_, form) => {
                form.set("name", details.name);
                form.set("password", details.password);
                return action({}, form);
              }}
            />
          ) : (
            <>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {signup ? t.createHousehold : t.welcomeBack}
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {signup ? t.signupSubtitle : t.loginSubtitle}
              </p>

              {resetSuccess && <p role="status" className="mt-4 rounded-xl bg-primary/10 p-3 text-sm text-primary">{t.resetSuccess}</p>}
              {googleError && (
                <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                  {googleError === "link" ? t.linkRequired : t.googleError}
                </p>
              )}
              {googleEnabled && (
                <form action={googleSignInAction} className="mt-6">
                  <GoogleButton label={t.googleContinue} />
                  <div className="mt-5 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />{t.orEmail}<span className="h-px flex-1 bg-border" />
                  </div>
                </form>
              )}

              <form action={formAction} className="mt-6 space-y-5">
                {signup && (
                  <div className="space-y-2">
                    <Label htmlFor="name">{t.name}</Label>
                    <div className="relative">
                      <UserRound aria-hidden className={icon} />
                      <Input id="name" name="name" pattern=".*\S.*" maxLength={80} placeholder={t.namePlaceholder} autoComplete="name" className={field} required />
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="email">{t.email}</Label>
                  <div className="relative">
                    <Mail aria-hidden className={icon} />
                    <Input id="email" name="email" type="email" defaultValue={signup ? state.email : undefined} placeholder={t.emailPlaceholder}
                      autoComplete="email" autoCapitalize="none" className={field} required />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="password">{t.password}</Label>
                    {!signup && (
                      <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
                        {t.forgotPassword}
                      </Link>
                    )}
                  </div>
                  <div className="relative">
                    <LockKeyhole aria-hidden className={icon} />
                    <Input id="password" name="password" type={visible ? "text" : "password"}
                      minLength={signup ? 6 : undefined} maxLength={signup ? 200 : undefined}
                      autoComplete={signup ? "new-password" : "current-password"} placeholder="••••••••"
                      className={`${field} pe-12`} required />
                    <button type="button" onClick={() => setVisible(!visible)}
                      aria-label={visible ? t.hidePassword : t.showPassword}
                      className="absolute inset-y-0 end-0 grid w-12 place-items-center rounded-xl text-muted-foreground hover:text-foreground">
                      {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                    </button>
                  </div>
                </div>
                {state.error && <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
                <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl font-semibold">
                  {signup ? t.sendCode : t.login}
                  {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4 rtl:rotate-180" />}
                </Button>
              </form>
            </>
          )}
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {signup ? t.alreadyHaveAccount : t.newToApp}{" "}
            <Link href={signup ? "/login" : "/signup"} className="font-semibold text-primary hover:underline">
              {signup ? t.login : t.createAHousehold}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
