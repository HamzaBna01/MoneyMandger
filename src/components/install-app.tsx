"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { Check, ChevronRight, Download, EllipsisVertical, PlusSquare, Share, X } from "lucide-react";
import { installMode, promptInstall, subscribeInstall } from "@/lib/app-install";
import { useDict } from "./i18n-provider";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

function AppIcon({ size }: { size: number }) {
  return (
    <Image src="/barakah-192.png" alt="" width={size} height={size} unoptimized
      className="shrink-0 rounded-[23%] shadow-lg shadow-black/15 ring-1 ring-white/15" />
  );
}

export function InstallApp() {
  const t = useDict().install;
  const mode = useSyncExternalStore(subscribeInstall, installMode, () => null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  if (!mode) return null;
  const native = mode === "native";
  const steps = native ? [] : t[mode];
  const firstIcon = mode === "ios" || mode === "mac" ? Share : EllipsisVertical;
  const icons = [firstIcon, PlusSquare, Check];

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
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-start transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring">
        <AppIcon size={44} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t.title}</span>
          <span className="block text-sm text-muted-foreground">{t.hint}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-primary rtl:rotate-180" />
      </button>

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
