import { format, parseISO } from "date-fns";
import { addMonthsToKey } from "./utils";
import type { Card, Expense } from "./types";

/** Most issuers close the invoice about this many days before it's due. */
export const DEFAULT_CLOSING_DAYS_BEFORE = 5;

type CycleCard = Pick<Card, "dueDay" | "closingDaysBefore">;

/** Due date of the invoice named `monthKey` ("yyyy-MM"); a due day past the month's end lands on its last day. */
export function dueDateForMonth(monthKey: string, dueDay: number): Date {
  const [year, month] = monthKey.split("-").map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  return new Date(year, month - 1, Math.min(dueDay, daysInMonth));
}

/** The day the invoice due in `monthKey` closes. Purchases from this day on belong to the following invoice. */
export function closingDateForMonth(monthKey: string, card: CycleCard): Date | null {
  if (!card.dueDay) return null;
  const date = dueDateForMonth(monthKey, card.dueDay);
  date.setDate(date.getDate() - (card.closingDaysBefore ?? DEFAULT_CLOSING_DAYS_BEFORE));
  return date;
}

/**
 * Which invoice a purchase lands on, as the "yyyy-MM" month that invoice is
 * DUE. E.g. due day 5, closing 5 days before: a purchase on Dec 30 is due
 * Jan 5 ("2027-01"), one on Dec 31 (closing day) is due Feb 5 ("2027-02").
 * Cards without a due day have no cycle, so the calendar month is used.
 */
export function invoiceMonthFor(dateISO: string, card: CycleCard | undefined): string {
  let monthKey = dateISO.slice(0, 7);
  if (!card?.dueDay || !/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return monthKey;
  const purchase = parseISO(dateISO);
  while (purchase >= closingDateForMonth(monthKey, card)!) monthKey = addMonthsToKey(monthKey, 1);
  return monthKey;
}

/** The invoice a purchase made today would land on. */
export function openInvoice(card: CycleCard) {
  if (!card.dueDay) return null;
  const monthKey = invoiceMonthFor(format(new Date(), "yyyy-MM-dd"), card);
  return {
    monthKey,
    closingDate: closingDateForMonth(monthKey, card)!,
    dueDate: dueDateForMonth(monthKey, card.dueDay),
  };
}

/**
 * Expenses saved before billing cycles existed (no stored `invoiceMonth`)
 * that the card's closing date would put on a different invoice. Invoices
 * already marked paid are settled history and are never touched.
 */
export function misplacedExpenses(card: Card, expenses: Expense[]) {
  return expenses
    .filter((e) => e.cardId === card.id && !e.invoiceMonth)
    .filter((e) => !card.paidInvoiceCycles?.includes(e.date.slice(0, 7)))
    .map((e) => ({ id: e.id, currentMonth: e.date.slice(0, 7), invoiceMonth: invoiceMonthFor(e.date, card) }))
    .filter((m) => m.invoiceMonth !== m.currentMonth);
}
