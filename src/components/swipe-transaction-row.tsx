"use client";

import { useId, useRef } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useDict } from "@/components/i18n-provider";
import { TransactionRow, type TxRowData } from "@/components/transaction-row";
import { fmt } from "@/lib/i18n/interpolate";

export function SwipeTransactionRow({
  tx, open, onOpenChange, onEdit, onDelete, deleting,
}: {
  tx: TxRowData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const dict = useDict();
  const actionsId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const label = fmt(dict.transactions.rowActions, { name: tx.title });

  return (
    <div
      className={`relative max-md:touch-pan-y max-md:touch-pinch-zoom max-md:overflow-hidden max-md:transition-[padding] motion-reduce:transition-none ${open ? "max-md:pr-[min(42%,9rem)]" : ""}`}
      onPointerDown={(e) => {
        suppressClick.current = false;
        start.current = e.isPrimary && e.pointerType !== "mouse" && window.matchMedia("(width < 48rem)").matches
          ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
      }}
      onPointerMove={(e) => {
        const origin = start.current;
        if (origin?.id !== e.pointerId) return;
        const dx = Math.abs(e.clientX - origin.x);
        const dy = Math.abs(e.clientY - origin.y);
        if (!suppressClick.current && dy > 8 && dy >= dx) start.current = null;
        else if (dx > 10 && dx > dy * 1.3) suppressClick.current = true;
      }}
      onPointerCancel={() => { start.current = null; }}
      onPointerUp={(e) => {
        const origin = start.current;
        start.current = null;
        if (origin?.id !== e.pointerId) return;
        const dx = e.clientX - origin.x;
        if (Math.abs(dx) >= 32 && Math.abs(dx) > Math.abs(e.clientY - origin.y) * 1.3) {
          suppressClick.current = true;
          onOpenChange(dx < 0);
        }
      }}
      onClickCapture={(e) => {
        if (e.detail && suppressClick.current) {
          e.preventDefault();
          e.stopPropagation();
        }
        suppressClick.current = false;
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape" && window.matchMedia("(width < 48rem)").matches) {
          onOpenChange(false);
          toggle.current?.focus();
        }
      }}
    >
      <TransactionRow tx={tx} onClick={onEdit} />
      <button
        ref={toggle}
        type="button"
        aria-controls={actionsId}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:start-1 focus-visible:top-1 focus-visible:z-10 focus-visible:rounded-md focus-visible:bg-popover focus-visible:p-2 focus-visible:text-sm md:hidden"
      >
        {label}
      </button>
      <div
        id={actionsId}
        role="group"
        aria-label={label}
        inert={!open}
        dir="ltr"
        className={`absolute inset-y-0 right-0 grid w-[min(42%,9rem)] grid-cols-2 overflow-hidden md:hidden ${open ? "" : "invisible"}`}
      >
        <button type="button" onClick={onEdit} className="flex min-h-11 flex-col items-center justify-center gap-0.5 bg-emerald-50 text-xs font-medium text-emerald-800 focus-visible:-outline-offset-2 dark:bg-emerald-950 dark:text-emerald-200">
          <Pencil aria-hidden className="size-4" />{dict.transactions.edit}
        </button>
        <button type="button" onClick={onDelete} disabled={deleting} className="flex min-h-11 flex-col items-center justify-center gap-0.5 bg-rose-50 text-xs font-medium text-rose-800 focus-visible:-outline-offset-2 disabled:opacity-60 dark:bg-rose-950 dark:text-rose-200">
          <Trash2 aria-hidden className="size-4" />{dict.common.delete}
        </button>
      </div>
    </div>
  );
}
