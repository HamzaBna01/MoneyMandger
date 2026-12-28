"use client";

import { useEffect, useState } from "react";
import { BellRing, CheckCircle2, Loader2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { disablePush, enablePush } from "@/app/(dashboard)/credits/notifications";
import { reminderOptions } from "@/lib/credit-reminders";
import { cn } from "@/lib/utils";
import { useDict } from "./i18n-provider";
import { Button } from "./ui/button";

export interface ReminderSettings {
  open: boolean;
  days: number;
  endpointHash?: string;
  publicKey?: string;
}

async function matches(subscription: PushSubscription, hash: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(subscription.endpoint));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("") === hash;
}

type Status = "checking" | "ready" | "enabled" | "blocked" | "install" | "unsupported" | "unavailable";

async function checkDevice(settings: ReminderSettings): Promise<Status> {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios && !matchMedia("(display-mode: standalone)").matches) return "install";
  if (!window.isSecureContext || !("serviceWorker" in navigator)
    || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (!settings.publicKey) return "unavailable";
  if (Notification.permission === "denied") return "blocked";

  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  return subscription && settings.endpointHash && Notification.permission === "granted"
    && await matches(subscription, settings.endpointHash) ? "enabled" : "ready";
}

export function DeviceNotifications({ settings, onClose }: {
  settings: ReminderSettings;
  onClose: () => void;
}) {
  const { common, credits } = useDict();
  const t = credits.reminders;
  const [days, setDays] = useState(settings.days);
  const [status, setStatus] = useState<Status>("checking");
  const [pending, setPending] = useState(false);
  const enabled = status === "enabled";
  const available = enabled || status === "ready";

  useEffect(() => {
    let ignore = false;
    checkDevice(settings).then(result => {
      if (!ignore) setStatus(result);
    }).catch(() => { if (!ignore) setStatus("unsupported"); });
    return () => { ignore = true; };
  }, [settings]);

  async function save() {
    if (!settings.publicKey) return;
    setPending(true);
    try {
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        if (permission === "denied") setStatus("blocked");
        else toast.error(t.permission);
        return;
      }
      const { pushManager } = await navigator.serviceWorker.ready;
      let subscription = await pushManager.getSubscription();
      const applicationServerKey = Uint8Array.from(
        atob(settings.publicKey.replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0)
      );
      const key = subscription?.options.applicationServerKey;
      if (subscription && key && !new Uint8Array(key).every((byte, i) => byte === applicationServerKey[i])) {
        await subscription.unsubscribe();
        subscription = null;
      }
      subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      if (!await enablePush(days, subscription.toJSON())) throw new Error();
      toast.success(t.saved);
      setStatus("enabled");
    } catch {
      toast.error(t.failed);
    } finally {
      setPending(false);
    }
  }

  async function disable() {
    setPending(true);
    try {
      await disablePush();
      const registration = await navigator.serviceWorker?.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription && settings.endpointHash && await matches(subscription, settings.endpointHash)) {
        await subscription.unsubscribe();
      }
      toast.success(t.disabled);
      onClose();
    } catch {
      toast.error(common.couldNotUpdate);
    } finally {
      setPending(false);
    }
  }

  async function preview() {
    try {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification("Barakah", {
        body: t.testBody, icon: "/barakah-192.png", tag: "barakah-test",
      });
    } catch {
      toast.error(t.failed);
    }
  }

  const Icon = enabled ? CheckCircle2 : Smartphone;
  const labels = [t.one, t.three, t.seven];
  return (
    <section className="min-w-0 space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-3">
        <Icon className="size-9 shrink-0 rounded-xl bg-primary/10 p-2 text-primary" />
        <div>
          <h3 className="text-sm font-semibold">{t.device}</h3>
          <p role="status" className="text-xs text-muted-foreground">{status === "checking" ? common.loading : t[status]}</p>
        </div>
      </div>
      {available && (
        <fieldset disabled={pending} className="min-w-0">
          <legend className="mb-2 text-sm font-semibold">{t.when}</legend>
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1">
            {reminderOptions.map((value, i) => (
              <label key={value} className={cn("grid min-h-10 cursor-pointer place-items-center rounded-xl text-center text-xs font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring",
                value === days ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                <input type="radio" className="sr-only" name="reminder-days" value={value}
                  checked={days === value} onChange={() => setDays(value)} />
                {labels[i]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {available && (enabled && days === settings.days ? (
        <Button variant="outline" className="h-11 w-full rounded-full" disabled={pending} onClick={preview}>
          <BellRing />{t.test}
        </Button>
      ) : (
        <Button className="h-11 w-full rounded-full" disabled={pending} onClick={save}>
          {pending && <Loader2 className="animate-spin" />}{enabled ? common.saveChanges : t.enable}
        </Button>
      ))}
      {settings.endpointHash && (
        <Button variant="ghost" disabled={pending} className="h-10 w-full rounded-full text-muted-foreground" onClick={disable}>
          {t.disable}
        </Button>
      )}
    </section>
  );
}
