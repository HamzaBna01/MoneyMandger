"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, LayoutGrid, List, Pencil, Plus, Search, Tags, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CategoryIcon } from "@/components/category-icon";
import { CategoryDialog, type CategoryInitial } from "@/components/category-dialog";
import { useI18n } from "@/components/i18n-provider";
import { tCategory } from "@/lib/i18n/get-dictionary";
import { cn } from "@/lib/utils";

type CategoryView = CategoryInitial & { id: string };
const kinds = ["EXPENSE", "INCOME"] as const;

function searchKey(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function CategoriesClient({ categories, canEdit }: {
  categories: CategoryView[];
  canEdit: boolean;
}) {
  const { dict, locale } = useI18n();
  const t = dict.categoriesPage;
  const [editing, setEditing] = useState<CategoryInitial | null>(null);
  const [kind, setKind] = useState<CategoryView["kind"]>("EXPENSE");
  const [query, setQuery] = useState("");
  const [grid, setGrid] = useState(true);

  const needle = searchKey(query);
  const matches = categories
    .map(c => ({ ...c, label: tCategory(dict, c.name) }))
    .filter(c => searchKey(c.label).includes(needle) || searchKey(c.name).includes(needle));
  const groups = {
    EXPENSE: matches.filter(c => c.kind === "EXPENSE"),
    INCOME: matches.filter(c => c.kind === "INCOME"),
  };
  const items = groups[kind].sort((a, b) => a.label.localeCompare(b.label, locale));

  return (
    <div className="space-y-5 pb-4 sm:space-y-6">
      <header className="group relative isolate flex min-h-36 items-center overflow-hidden rounded-3xl border border-primary/20 bg-linear-to-br from-[var(--hero-start)] to-[var(--hero-end)] ps-5 text-white shadow-lg shadow-black/10 sm:min-h-48 sm:ps-9">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_25%,var(--hero-haze),transparent_60%)] rtl:-scale-x-100" />
        <div aria-hidden className="absolute inset-y-0 end-0 -z-10 w-4/5 bg-[repeating-radial-gradient(ellipse_at_76%_145%,transparent_0_8px,var(--etch)_9px,transparent_10px_17px)] mask-l-from-20% rtl:-scale-x-100" />
        <div className="shrink-0 space-y-4 py-5 sm:space-y-5">
          <h1 className="font-heading text-[clamp(1.5rem,7vw,2.5rem)] leading-tight font-bold tracking-tight">{t.title}</h1>
          {canEdit && (
            <Button className="h-11 rounded-full bg-[var(--light)] px-3 text-xs font-bold text-[color:var(--hero-end)] shadow-md hover:bg-[var(--pale)] min-[380px]:px-4 min-[380px]:text-sm sm:px-5"
              aria-haspopup="dialog" onClick={() => setEditing({ name: "", icon: "circle", kind })}>
              <Plus className="size-4.5" />{t.add}
            </Button>
          )}
        </div>
        <div aria-hidden className="ms-auto w-1/2 origin-[54%_20%] self-stretch palette-art bg-[url(/category-tags.svg)] motion-reduce:bg-[url(/category-tags.svg#still)] bg-contain bg-center bg-no-repeat sm:my-2 sm:me-[3%] sm:w-2/5 motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:-rotate-6" />
      </header>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <fieldset aria-label={t.title} className="relative isolate grid min-w-0 grid-cols-2 rounded-full bg-muted p-1 ring-1 ring-border/60 md:w-[48%] md:max-w-sm">
          <span aria-hidden className={cn(
            "absolute inset-y-1 start-1 -z-10 w-[calc(50%-0.25rem)] rounded-full bg-primary shadow-sm motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out",
            kind === "INCOME" && "translate-x-full rtl:-translate-x-full"
          )} />
          {kinds.map(value => (
            <label key={value} className={cn(
              "flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-1 text-sm font-semibold outline-offset-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring",
              value === kind ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            )}>
              <input type="radio" className="sr-only" name="category-kind" checked={value === kind} onChange={() => setKind(value)} />
              {value === "EXPENSE" ? t.expenses : t.income}
              <span className="min-w-5 rounded-full bg-current/10 px-1.5 py-0.5 text-xs tabular-nums">{groups[value].length}</span>
            </label>
          ))}
        </fieldset>
        <div className="flex min-w-0 items-center gap-2.5 md:flex-1 md:justify-end">
          <div className="relative flex min-w-0 flex-1 items-center md:max-w-xs">
            <Search className="pointer-events-none absolute start-4 size-4.5 text-muted-foreground" />
            <Input aria-label={t.search} placeholder={t.search} value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === "Escape") setQuery(""); }}
              className={cn("h-12 rounded-2xl bg-popover ps-11 placeholder:text-sm", query && "pe-11")} />
            {query && (
              <button type="button" aria-label={t.clear} onClick={() => setQuery("")}
                className="absolute end-0 grid size-11 place-items-center rounded-full text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            )}
          </div>
          <div className="flex rounded-2xl border bg-popover/80 p-0.5">
            {([["grid", LayoutGrid], ["list", List]] as const).map(([key, Icon]) => (
              <button key={key} type="button" aria-label={t[key]} title={t[key]} aria-pressed={grid === (key === "grid")}
                onClick={() => setGrid(key === "grid")}
                className="grid size-10.5 cursor-pointer place-items-center rounded-[13px] text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-primary/12 aria-pressed:text-primary">
                <Icon className="size-4.5" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {items.length ? (
        <ul key={kind + (grid ? "-grid" : "-list")} className={grid
          ? "grid grid-cols-2 gap-2.5 min-[350px]:grid-cols-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-5 xl:grid-cols-6"
          : "divide-y overflow-hidden rounded-3xl border bg-popover/90"}>
          {items.map(({ label, ...category }, index) => {
            const style = cn(
              "group relative isolate flex h-full w-full min-w-0 items-center overflow-hidden focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring",
              grid
                ? "flex-col gap-2.5 rounded-[1.35rem] border bg-popover/95 px-1.5 py-4 shadow-[0_8px_22px_-16px_var(--shadow-tint)] hover:border-primary/40 sm:gap-3 sm:px-3 sm:py-5 motion-safe:transition motion-safe:hover:-translate-y-1 motion-safe:active:scale-95"
                : "gap-3 px-4 py-3 text-start hover:bg-primary/5 sm:px-5"
            );
            const Action = canEdit ? Pencil : ChevronRight;
            const content = (
              <>
                <CategoryIcon icon={category.icon} className={cn("rounded-2xl", grid &&
                  "size-13 shadow-[inset_0_2px_1px_#ffffff42,inset_0_-2px_2px_#00000009,0_6px_14px_-9px_currentColor] before:absolute before:inset-0 before:-z-10 before:bg-[radial-gradient(ellipse_at_50%_0%,currentColor,transparent_80%)] before:opacity-[0.08] sm:size-15 [&>svg]:size-6 sm:[&>svg]:size-7")} />
                <span dir="auto" className={cn("min-w-0 text-sm leading-snug font-semibold [overflow-wrap:anywhere]",
                  grid ? "text-[13px] sm:text-sm" : "flex-1")}>{label}</span>
                <Action aria-hidden className={cn("size-4 shrink-0 text-muted-foreground",
                  grid && "absolute end-3 top-3 size-3.5 opacity-0 transition-opacity group-focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100",
                  !canEdit && "rtl:rotate-180")} />
              </>
            );
            return (
              <li key={category.id}
                style={{ transitionDelay: Math.min(index, 9) * 18 + "ms" }}
                className={cn("min-w-0", !needle &&
                  "motion-safe:transition-[opacity,translate,scale] motion-safe:duration-300 motion-safe:ease-out motion-safe:starting:translate-y-3 motion-safe:starting:scale-95 motion-safe:starting:opacity-25")}>
                {canEdit ? (
                  <button type="button" aria-haspopup="dialog" aria-label={t.dialog.editTitle + " · " + label} className={cn(style, "cursor-pointer")}
                    onClick={() => setEditing(category)}>{content}</button>
                ) : (
                  <Link href={{ pathname: "/transactions", query: { categoryId: category.id } }} prefetch={false}
                    aria-label={dict.nav.transactions + " · " + label} className={style}>{content}</Link>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div role="status" className="flex flex-col items-center gap-3 rounded-3xl border bg-popover/80 p-8 text-center text-sm text-muted-foreground">
          <Tags className="size-12 rounded-full bg-primary/10 p-3 text-primary" />
          {needle ? t.noResults : t.empty}
          {needle && <Button variant="outline" className="h-10 rounded-full px-4" onClick={() => setQuery("")}>{t.clear}</Button>}
        </div>
      )}

      {editing && canEdit && (
        <CategoryDialog initial={editing} onClose={() => setEditing(null)}
          onSaved={value => { setKind(value); setQuery(""); }} />
      )}
    </div>
  );
}
