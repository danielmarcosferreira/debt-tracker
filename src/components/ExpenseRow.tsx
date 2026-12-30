"use client";

import { Check } from "lucide-react";
import { useLanguage } from "@/lib/language-context";
import { markExpensePaid } from "@/lib/data";
import { billingMonth, cn, formatCurrency, formatDate } from "@/lib/utils";
import { monthName } from "./cycle";
import type { Expense } from "@/lib/types";

/**
 * The one expense row used everywhere. With `onEdit` it is editable (tap the
 * row to edit, tap the circle to mark paid); without it, read-only.
 */
export function ExpenseRow({
  expense: e,
  meta,
  onEdit,
  showInvoice = false,
}: {
  expense: Expense;
  /** Extra context after the date, e.g. card or person name. */
  meta?: string;
  onEdit?: (expense: Expense) => void;
  showInvoice?: boolean;
}) {
  const { t, language } = useLanguage();

  const dot = (
    <span
      className={cn(
        "flex h-6 w-6 items-center justify-center rounded-full border-2",
        e.paid ? "border-paid bg-paid text-surface" : "border-muted/50"
      )}
    >
      {e.paid && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}
    </span>
  );

  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold">{e.description}</span>
        <span className="block truncate text-sm text-muted">
          {showInvoice
            ? t("cycle.toPay", { month: monthName(billingMonth(e), language) })
            : formatDate(e.date, language).replace(/,? (de )?\d{4}$/, "")}
          {meta && <span className="ml-2">{meta}</span>}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className={cn("block font-display text-base font-bold", e.paid && "text-muted")}>
          {formatCurrency(e.amount, e.currency)}
        </span>
        {e.installment && (
          <span className="block text-sm text-muted">
            {e.installment.index}/{e.installment.count}
          </span>
        )}
        {e.split && (
          <span className="block text-sm text-muted">
            {t("split.partOf", { amount: formatCurrency(e.split.total, e.currency) })}
          </span>
        )}
      </span>
    </>
  );

  return (
    <div className="flex items-center gap-1 pr-4" data-expense={e.description}>
      {onEdit ? (
        <>
          <button
            type="button"
            onClick={() => markExpensePaid(e.id, !e.paid)}
            aria-label={t(e.paid ? "row.unpay" : "row.pay", { name: e.description })}
            aria-pressed={e.paid}
            className="ml-1 flex h-12 w-11 shrink-0 items-center justify-center"
          >
            {dot}
          </button>
          <button type="button" onClick={() => onEdit(e)} className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left">
            {body}
          </button>
        </>
      ) : (
        <>
          <span className="ml-1 flex h-12 w-11 shrink-0 items-center justify-center">{dot}</span>
          <div className="flex min-w-0 flex-1 items-center gap-3 py-3">{body}</div>
        </>
      )}
    </div>
  );
}

/** Rounded surface holding a divided list of rows. */
export const listSurface = "divide-y divide-line overflow-hidden rounded-2xl bg-surface";
