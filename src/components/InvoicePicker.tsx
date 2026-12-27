"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/lib/language-context";
import { closingDateForMonth, dueDateForMonth } from "@/lib/billing";
import { addMonthsToKey, formatMonthYear } from "@/lib/utils";
import { shortDate } from "./cycle";
import type { Card } from "@/lib/types";

/** Shows which invoice an expense will land on, and lets the user nudge it when the bank closed early or late. */
export function InvoicePicker({
  card,
  value,
  suggested,
  onChange,
}: {
  card: Card;
  value: string;
  suggested: string;
  onChange: (monthKey: string | null) => void;
}) {
  const { t, language } = useLanguage();
  const closing = closingDateForMonth(value, card);
  const move = (delta: number) => {
    const next = addMonthsToKey(value, delta);
    onChange(next === suggested ? null : next);
  };
  const arrow = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-brand";

  return (
    <div data-testid="invoice-picker" className="flex items-center gap-1 rounded-2xl bg-brand-soft p-1.5">
      <button type="button" onClick={() => move(-1)} aria-label={t("invoice.earlier")} className={arrow}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="min-w-0 flex-1 text-center" aria-live="polite">
        <p className="text-xs text-muted">{t("invoice.label")}</p>
        <p className="font-display text-lg font-bold leading-tight">{formatMonthYear(value, language)}</p>
        {card.dueDay && closing && (
          <p className="flex flex-wrap justify-center gap-x-3 text-sm text-muted">
            <span>{t("invoice.closes", { date: shortDate(closing, language) })}</span>
            <span>{t("invoice.due", { date: shortDate(dueDateForMonth(value, card.dueDay), language) })}</span>
          </p>
        )}
        {value !== suggested && <p className="text-sm font-semibold text-brand">{t("invoice.manual")}</p>}
        {card.paidInvoiceCycles?.includes(value) && (
          <p className="text-sm font-semibold text-due">{t("invoice.alreadyPaid")}</p>
        )}
      </div>
      <button type="button" onClick={() => move(1)} aria-label={t("invoice.later")} className={arrow}>
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
