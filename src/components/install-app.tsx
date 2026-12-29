"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, ChevronRight, Download, EllipsisVertical, PlusSquare, Share, X } from "lucide-react";
import { installMode, installSnoozed, promptInstall, snoozeInstall, subscribeInstall } from "@/lib/app-install";
import { useDict } from "./i18n-provider";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

function AppIcon({ size }: { size: number }) {
  return (
    <Image src="/barakah-192.png" alt="" width={size} height={size} unoptimized
      className="shrink-0 rounded-[23%] shadow-lg shadow-black/15 ring-1 ring-white/15" />
  );
}

export function InstallApp({ placement }: { placement: "home" | "settings" }) {
  const t = useDict().install;
  const mode = useSyncExternalStore(subscribeInstall, installMode, () => null);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const home = placement === "home";

  useEffect(() => {
    if ("serviceWorker" in navigator && window.isSecureContext) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        // The browser can still offer its own installation options.
      });
    }
    if (!home || installSnoozed()) return;
    // Let the sign-in animation finish before showing a non-blocking invitation.
    const timer = window.setTimeout(() => setVisible(!installSnoozed()), 5000);
    return () => window.clearTimeout(timer);
  }, [home]);

  if (!mode) return null;
  const native = mode === "native";
  const steps = native ? [] : t[mode];
  const firstIcon = mode === "ios" || mode === "mac" ? Share : EllipsisVertical;
  const icons = [firstIcon, PlusSquare, Check];

  function dismiss() {
    snoozeInstall();
    setVisible(false);
  }

  async function install() {
    setPending(true);
    try {
      await promptInstall();
      setOpen(false);
    } catch {
      // If the one-use event expired, show the browser's manual steps.
      setOpen(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {home ? (
        visible && (native || mode === "ios" || mode === "android") && (
          <aside aria-label={t.title}
            className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+5.25rem)] z-30 mx-auto flex max-w-md items-center gap-3 rounded-3xl border border-primary/25 bg-popover p-4 pe-12 shadow-[0_12px_42px_-10px_#0005] motion-safe:animate-in motion-safe:slide-in-from-bottom-4 motion-safe:fade-in motion-safe:duration-500 md:inset-x-auto md:end-6 md:bottom-6 md:w-96">
            <AppIcon size={52} />
            <div className="min-w-0">
              <p className="font-semibold tracking-tight">{t.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t.hint}</p>
              <Button type="button" disabled={pending} aria-haspopup="dialog"
                className="mt-2 h-10 rounded-full px-4 text-sm font-semibold"
                onClick={() => { dismiss(); if (native) void install(); else setOpen(true); }}>
                <Download />{native ? t.action : t.guide}
              </Button>
            </div>
            <Button type="button" size="icon" variant="ghost" aria-label={t.later}
              onClick={dismiss} className="absolute end-1.5 top-1.5 size-10 rounded-full text-muted-foreground">
              <X className="size-4" />
            </Button>
          </aside>
        )
      ) : (
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
          className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-start transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring">
          <AppIcon size={44} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{t.title}</span>
            <span className="block text-sm text-muted-foreground">{t.hint}</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-primary rtl:rotate-180" />
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false}
          className="max-h-[92dvh] gap-0 overflow-y-auto rounded-[1.75rem] p-0 sm:max-w-sm">
          <div className="relative isolate grid place-items-center overflow-hidden bg-linear-to-br from-[var(--hero-start)] to-[var(--hero-end)] py-7">
            <div aria-hidden className="absolute inset-0 -z-10 bg-[repeating-radial-gradient(circle_at_center,var(--etch)_0_1px,transparent_1px_15px),radial-gradient(circle_at_center,var(--hero-haze),transparent_70%)]" />
            <AppIcon size={72} />
            <Button type="button" variant="ghost" size="icon" aria-label={t.close} onClick={() => setOpen(false)}
              className="absolute end-2 top-2 size-10 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white">
              <X />
            </Button>
          </div>
          <div className="space-y-5 p-5 sm:p-6">
            <div className="space-y-1.5 text-center">
              <DialogTitle className="text-xl font-bold tracking-tight">{t.title}</DialogTitle>
              <DialogDescription>{t.hint}</DialogDescription>
            </div>
            {!native && (
              <ol className="space-y-3">
                {steps.map((step, i) => {
                  const Icon = icons[i];
                  return (
                    <li key={step} className="flex items-center gap-3 text-sm leading-relaxed">
                      <Icon className="size-10 shrink-0 rounded-2xl bg-primary/10 p-2.5 text-primary" />
                      <span>{step}</span>
                    </li>
                  );
                })}
              </ol>
            )}
            <Button type="button" disabled={pending} className="h-11 w-full rounded-full font-semibold"
              onClick={native ? install : () => setOpen(false)}>
              {native ? <><Download />{t.action}</> : t.done}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
