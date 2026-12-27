"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/language-context";
import { upcomingDueDates } from "@/lib/aggregates";
import { cn, formatCurrency } from "@/lib/utils";
import { cycleFor, dueLabel, faceColor, invoiceTotal, monthName, shortDate } from "./cycle";
import type { Card, Expense } from "@/lib/types";

export function CardFace({
  card,
  expenses,
  href,
  className,
}: {
  card: Card;
  expenses: Expense[];
  href?: string;
  className?: string;
}) {
  const { t, language } = useLanguage();
  const cycle = cycleFor(card, expenses);
  const unpaid = expenses.filter((e) => e.cardId === card.id && !e.paid).reduce((s, e) => s + e.amount, 0);
  // An earlier invoice that already closed and is still waiting to be paid.
  const oldest = upcomingDueDates([card], expenses, Number.POSITIVE_INFINITY)[0];
  const pending = oldest && cycle && oldest.monthKey < cycle.monthKey ? oldest : null;

  const face = (
    <div
      className="relative flex flex-col gap-4 overflow-hidden rounded-[1.25rem] p-4 text-white shadow-lg shadow-black/15"
      style={{ backgroundColor: faceColor(card.color) }}
    >
      <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full border-[28px] border-white/10" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-lg font-semibold leading-tight">{card.name}</p>
          <p className="truncate text-sm text-white/85">
            {card.last4 ? `•••• ${card.last4}` : card.bank || t("cards.creditCardFallback")}
          </p>
        </div>
        <svg width="34" height="26" viewBox="0 0 34 26" aria-hidden="true" className="shrink-0">
          <rect width="34" height="26" rx="5" fill="#f3d9a0" />
          <path d="M0 9h11v8H0M34 9H23v8h11M11 0v26M23 0v26M11 13h12" stroke="#8a6a2a" strokeWidth="1" fill="none" />
        </svg>
      </div>

      <div className="relative">
        <p className="text-sm text-white/85">
          {cycle ? `${t("cycle.open")}, ${monthName(cycle.monthKey, language)}` : t("cycle.unpaid")}
        </p>
        <p className="font-display text-3xl font-bold leading-tight">
          {formatCurrency(cycle ? cycle.total : unpaid, card.currency)}
        </p>
      </div>

      {cycle ? (
        <div className="relative">
          <div className="relative h-1.5 rounded-full bg-white/25" aria-hidden="true">
            <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${cycle.todayPct}%` }} />
            <span
              className="absolute -top-1 h-3.5 w-0.5 bg-white"
              style={{ left: `${cycle.closingPct}%` }}
            />
            <span
              className="absolute -top-[3px] h-3 w-3 -translate-x-1/2 rounded-full border-2 border-white bg-current"
              style={{ left: `${cycle.todayPct}%`, color: faceColor(card.color) }}
            />
          </div>
          <div className="mt-2 flex justify-between gap-2 text-sm">
            <span>{t("invoice.closes", { date: shortDate(cycle.closingDate, language) })}</span>
            <span>{t("invoice.due", { date: shortDate(cycle.dueDate, language) })}</span>
          </div>
          {cycle.paid && <p className="mt-1 text-sm font-semibold">{t("cards.invoiceIsPaid")}</p>}
        </div>
      ) : (
        <p className="relative text-sm text-white/85">{t("cycle.noDueDay")}</p>
      )}

      {pending && (
        <div className="relative -mx-4 -mb-4 flex items-center justify-between gap-3 bg-sunken px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm text-muted">{t("cycle.toPay", { month: monthName(pending.monthKey, language) })}</p>
            <p className={cn("text-sm font-semibold", pending.overdue ? "text-overdue" : "text-due")}>
              {dueLabel(pending.daysUntil, t)}
            </p>
          </div>
          <p className="shrink-0 font-display text-lg font-bold text-ink">
            {formatCurrency(invoiceTotal(card.id, pending.monthKey, expenses), card.currency)}
          </p>
        </div>
      )}
    </div>
  );

  return href ? (
    <Link href={href} className={cn("block rounded-[1.25rem] active:opacity-90", className)}>
      {face}
    </Link>
  ) : (
    <div className={className}>{face}</div>
  );
}

/** Small swatch shaped like a card, for lists. */
export function CardThumb({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("relative block h-8 w-12 shrink-0 rounded-md", className)}
      style={{ backgroundColor: faceColor(color) }}
    >
      <span className="absolute left-1.5 top-2 h-2 w-2.5 rounded-[2px] bg-[#f3d9a0]" />
    </span>
  );
}
