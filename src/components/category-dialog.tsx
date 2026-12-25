"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Check, ChevronRight, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CategoryIcon } from "@/components/category-icon";
import { ICON_GROUPS, iconFor, toneFor, type CategoryKind } from "@/lib/categories";
import { useDict } from "@/components/i18n-provider";
import { tCategory } from "@/lib/i18n/get-dictionary";
import { fmt } from "@/lib/i18n/interpolate";
import { cn } from "@/lib/utils";
import { saveCategory, deleteCategory, type ActionState } from "@/app/(dashboard)/categories/actions";

export interface CategoryInitial {
  id?: string;
  name: string;
  kind: CategoryKind;
  icon: string;
}

export function CategoryDialog({ initial, onClose, onSaved }: {
  initial: CategoryInitial;
  onClose: () => void;
  onSaved: (kind: CategoryKind) => void;
}) {
  const dict = useDict();
  const t = dict.categoriesPage;
  const d = t.dialog;
  const { id } = initial;
  const originalLabel = tCategory(dict, initial.name);
  const [name, setName] = useState(originalLabel);
  const [kind, setKind] = useState(initial.kind);
  const [icon, setIcon] = useState(initial.icon);
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [state, formAction, saving] = useActionState<ActionState, FormData>(async (prev, data) => {
    // Keep the canonical name of a translated default when only its icon or type changed.
    if (data.get("name") === originalLabel) data.set("name", initial.name);
    const result = await saveCategory(prev, data);
    if (result.ok) {
      toast.success(id ? t.toast.updated : t.toast.added);
      onSaved(kind);
      onClose();
    }
    return result;
  }, {});

  function remove(categoryId: string) {
    startDelete(async () => {
      const result = await deleteCategory(categoryId);
      if (result.ok) {
        toast.success(t.toast.deleted);
        onClose();
      } else {
        toast.error(result.error ?? dict.common.couldNotDelete);
      }
    });
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving && !deleting) onClose(); }}>
      <DialogContent className="max-h-[92dvh] gap-5 overflow-y-auto rounded-3xl p-5 sm:max-w-md sm:p-6 [&_[data-slot=dialog-close]]:end-3 [&_[data-slot=dialog-close]]:start-auto">
        <DialogHeader className="pe-8">
          <DialogTitle className="text-xl font-semibold leading-tight [overflow-wrap:anywhere]">
            {confirming ? fmt(d.deleteTitle, { name: originalLabel }) : id ? d.editTitle : d.newTitle}
          </DialogTitle>
          <DialogDescription className={confirming ? "leading-relaxed" : "sr-only"}>
            {confirming ? d.deleteHint : d.description}
          </DialogDescription>
        </DialogHeader>

        {confirming && id ? (
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" className="h-11 rounded-xl" onClick={() => setConfirming(false)} disabled={deleting}>
              {dict.common.cancel}
            </Button>
            <Button variant="destructive" className="h-11 rounded-xl" onClick={() => remove(id)} disabled={deleting}>
              {deleting && <Loader2 className="size-4 animate-spin" />}{dict.common.delete}
            </Button>
          </div>
        ) : (
          <form action={formAction} className="space-y-5">
            {id && <input type="hidden" name="id" value={id} />}
            <input type="hidden" name="icon" value={icon} />

            <div className="flex items-end gap-3">
              <CategoryIcon key={icon} icon={icon} className="size-14 rounded-2xl motion-safe:animate-in motion-safe:zoom-in-75 [&>svg]:size-7" />
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="name">{d.name}</Label>
                <Input id="name" name="name" value={name} onChange={e => setName(e.target.value)}
                  placeholder={d.namePlaceholder} maxLength={40} required className="h-12 rounded-xl px-3" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1">
              {(["EXPENSE", "INCOME"] as const).map(value => {
                const Arrow = value === "EXPENSE" ? ArrowUpRight : ArrowDownLeft;
                return (
                  <label key={value} className={cn(
                    "flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-sm font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring",
                    kind === value ? "bg-popover text-foreground shadow-sm" : "text-muted-foreground"
                  )}>
                    <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
                    <Arrow className={cn("size-4", value === "EXPENSE" ? "text-negative" : "text-positive-strong")} />
                    {t.kinds[value]}
                  </label>
                );
              })}
            </div>

            <fieldset className="min-w-0">
              <legend className="mb-2 font-medium">{d.icon}</legend>
              <div className="max-h-[min(34dvh,17rem)] space-y-4 overflow-y-auto overscroll-contain rounded-2xl border bg-muted/25 p-3">
                {ICON_GROUPS.map(group => (
                  <div key={group.label}>
                    <p className="mb-2 text-xs font-medium text-muted-foreground">{d.groups[group.label]}</p>
                    <div className="grid grid-cols-4 gap-2.5 min-[355px]:grid-cols-5 sm:grid-cols-7">
                      {group.icons.map(key => {
                        const Icon = iconFor(key);
                        return (
                          <label key={key} className={cn(
                            "relative grid aspect-square cursor-pointer place-items-center rounded-xl transition-transform hover:scale-105 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring",
                            toneFor(key), icon === key && "ring-2 ring-primary ring-offset-2 ring-offset-popover"
                          )}>
                            <input type="radio" name="icon-choice" checked={key === icon} aria-label={key.replaceAll("-", " ")}
                              onChange={() => setIcon(key)} className="sr-only" />
                            <Icon className="size-5" />
                            {icon === key && (
                              <span className="absolute -end-1 -top-1 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
                                <Check className="size-3" strokeWidth={3} />
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>
            {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
            {id && (
              <Link href={{ pathname: "/transactions", query: { categoryId: id } }} prefetch={false}
                className="flex min-h-9 items-center justify-between text-sm font-semibold text-primary hover:underline">
                {d.viewTransactions}<ChevronRight className="size-4 rtl:rotate-180" />
              </Link>
            )}
            <div className="flex gap-3">
              {id && (
                <Button type="button" variant="destructive" className="size-12 rounded-xl" disabled={saving}
                  aria-label={dict.common.delete} title={dict.common.delete} onClick={() => setConfirming(true)}>
                  <Trash2 className="size-4.5" />
                </Button>
              )}
              <Button type="submit" disabled={saving} className="h-12 min-w-0 flex-1 rounded-xl px-2 font-semibold whitespace-normal">
                {saving && <Loader2 className="size-4 animate-spin" />}{id ? d.submitSave : d.submitAdd}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
