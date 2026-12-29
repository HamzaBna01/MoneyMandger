"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { Monitor, Sun, Moon, Sparkles, Check, Layers, PanelsTopLeft, RotateCcw } from "lucide-react";
import { appearanceCookie, finishes, palettes, parseAppearance, type Appearance } from "@/lib/appearance";
import { cn } from "@/lib/utils";
import { useDict } from "./i18n-provider";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "./ui/popover";
import { buttonVariants } from "./ui/button";

const Context = createContext<(Appearance & { choose: (value: Partial<Appearance>) => void }) | null>(null);

export function AppearanceProvider({ initial, children }: { initial: Appearance; children: ReactNode }) {
  const [appearance, setAppearance] = useState(initial);

  function choose(change: Partial<Appearance>) {
    const next = { ...appearance, ...change };
    const root = document.documentElement;
    root.dataset.palette = next.palette;
    root.dataset.finish = next.finish;
    root.dataset.oled = String(next.oled);
    root.dataset.reduced = String(next.reduced);
    const value = [next.palette, next.finish, next.oled ? "oled" : "normal", next.reduced ? "still" : "motion"].join(".");
    document.cookie = appearanceCookie + "=" + value + "; Path=/; Max-Age=31536000; SameSite=Lax";
    setAppearance(next);
  }

  return <Context.Provider value={{ ...appearance, choose }}>{children}</Context.Provider>;
}

export function useAppearance() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing appearance provider");
  return value;
}

export function AppearancePicker() {
  const t = useDict().appearance;
  return (
    <Popover>
      <PopoverTrigger title={t.title} aria-label={t.title}
        className={buttonVariants({ variant: "ghost", size: "icon" })}>
        <span aria-hidden className="palette-wheel" />
      </PopoverTrigger>
      <PopoverContent sideOffset={10} align="center"
        className="appearance-panel w-[min(22rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-5rem)] gap-3 overflow-y-auto rounded-3xl p-4 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <PopoverTitle className="font-display text-lg font-bold">{t.title}</PopoverTitle>
          <Reset />
        </div>
        <Preview />
        <Controls compact />
      </PopoverContent>
    </Popover>
  );
}

function Reset() {
  const { choose } = useAppearance();
  const t = useDict().appearance;
  return (
    <button type="button" onClick={() => choose(parseAppearance())}
      className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary/10">
      <RotateCcw className="size-3.5" />{t.reset}
    </button>
  );
}

function Preview() {
  const { palette, finish } = useAppearance();
  const t = useDict().appearance;
  return (
    <div className="palette-preview">
      <div className="flex flex-col justify-between gap-4">
        <span className="text-lg font-bold tracking-tight">Barakah</span>
        <span className="w-fit rounded-2xl bg-black/20 px-3 py-1 text-xs font-medium">{t[palette]} · {t[finish]}</span>
      </div>
      <div aria-hidden className="palette-wallet shrink-0"><span /><span /></div>
    </div>
  );
}

const segment = "flex min-h-11 flex-wrap cursor-pointer items-center justify-center gap-1 rounded-xl text-xs font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring sm:gap-2 sm:text-sm";
const active = "bg-primary text-primary-foreground shadow-sm";
const group = "grid grid-cols-3 gap-1 rounded-2xl border bg-muted/80 p-1";

function Controls({ compact = false }: { compact?: boolean }) {
  const { palette, finish, choose } = useAppearance();
  const t = useDict().appearance;
  const scope = compact ? "quick" : "settings";
  return (
    <>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-xs font-semibold text-muted-foreground">{t.palette}</legend>
        <div className={cn("grid", compact ? "grid-cols-7 gap-y-1" : "grid-cols-3 gap-2 sm:grid-cols-4")}>
          {palettes.map(value => (
            <label key={value} title={t[value]} className={cn("group flex cursor-pointer flex-col items-center gap-1.5 rounded-xl py-1 text-center text-xs font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring",
              !compact && "border py-3", !compact && value === palette && "border-primary bg-primary/5")}>
              <input className="sr-only" type="radio" name={scope + "-palette"} value={value} checked={palette === value}
                onChange={() => choose({ palette: value })} />
              <span data-palette={value} className={cn("palette-swatch grid place-items-center rounded-full motion-safe:transition-transform motion-safe:group-hover:scale-105", compact ? "size-[min(9vw,2.125rem)]" : "size-9")}>
                {value === palette && <Check className="size-5 rounded-full bg-black/70 p-0.5 text-white" />}
              </span>
              <span className={compact ? "sr-only" : "px-1"}>{t[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-xs font-semibold text-muted-foreground">{t.finish}</legend>
        <div className={group}>
          {finishes.map(value => {
            const Icon = { glass: Layers, aurora: Sparkles, pro: PanelsTopLeft }[value];
            return (
              <label key={value} className={cn(segment, finish === value ? active : "text-muted-foreground hover:text-foreground")}>
                <input className="sr-only" type="radio" name={scope + "-finish"} value={value} checked={finish === value}
                  onChange={() => choose({ finish: value })} />
                <Icon className="size-4" />{t[value]}
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}

export function AppearanceSettings() {
  const { oled, reduced, choose } = useAppearance();
  const { theme, setTheme } = useTheme();
  const t = useDict().appearance;
  return (
    <section className="grid items-start gap-4 rounded-3xl border bg-popover/90 p-4 shadow-sm sm:p-6 lg:grid-cols-[2fr_3fr] lg:gap-8">
      <div className="grid min-w-0 gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{t.title}</h2>
          <Reset />
        </div>
        <Preview />
        <fieldset className="min-w-0">
          <legend className="mb-2 text-xs font-semibold text-muted-foreground">{t.mode}</legend>
          <div className={group}>
            {(["system", "light", "dark"] as const).map(mode => {
              const Icon = { system: Monitor, light: Sun, dark: Moon }[mode];
              return <button key={mode} type="button" aria-pressed={theme === mode} onClick={() => setTheme(mode)}
                className={cn(segment, theme === mode && active)}><Icon className="size-4" />{t[mode]}</button>;
            })}
          </div>
        </fieldset>
        <div className="divide-y">
          {(["oled", "reduced"] as const).map(key => {
            const enabled = key === "oled" ? oled : reduced;
            return (
              <button key={key} role="switch" type="button" aria-checked={enabled} onClick={() => choose({ [key]: !enabled })}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 text-start text-sm font-medium">
                {t[key]}
                <span className={cn("flex h-6 w-11 shrink-0 rounded-full p-1", enabled ? "justify-end bg-primary" : "bg-muted-foreground/50")}>
                  <span className={cn("size-4 rounded-full", enabled ? "bg-primary-foreground" : "bg-white")} />
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">{t.local}</p>
      </div>
      <div className="grid min-w-0 gap-5"><Controls /></div>
    </section>
  );
}
