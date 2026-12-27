// Presentation helpers for the invoice cycle; all date rules come from lib/billing.
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { closingDateForMonth, openInvoice } from "@/lib/billing";
import { addMonthsToKey, billingMonth, formatMonthYear } from "@/lib/utils";
import type { Card, Expense, LanguageCode } from "@/lib/types";
import type { TranslationKey } from "@/lib/i18n";

export function shortDate(date: Date, language: LanguageCode) {
  return language === "pt" ? format(date, "d 'de' MMM", { locale: ptBR }) : format(date, "MMM d");
}

export function monthName(monthKey: string, language: LanguageCode) {
  const full = formatMonthYear(monthKey, language);
  return full.split(" ")[0];
}

export function invoiceTotal(cardId: string, monthKey: string, expenses: Expense[]) {
  return expenses
    .filter((e) => e.cardId === cardId && billingMonth(e) === monthKey)
    .reduce((sum, e) => sum + e.amount, 0);
}

const DAY = 86_400_000;

/** The open invoice of a card and where today sits between the last closing date and this due date. */
export function cycleFor(card: Card, expenses: Expense[]) {
  const open = openInvoice(card);
  if (!open) return null;
  const start = closingDateForMonth(addMonthsToKey(open.monthKey, -1), card)!;
  const span = Math.max(DAY, open.dueDate.getTime() - start.getTime());
  const at = (d: number) => Math.min(100, Math.max(0, ((d - start.getTime()) / span) * 100));
  return {
    ...open,
    total: invoiceTotal(card.id, open.monthKey, expenses),
    paid: !!card.paidInvoiceCycles?.includes(open.monthKey),
    closingPct: at(open.closingDate.getTime()),
    todayPct: at(new Date().setHours(0, 0, 0, 0)),
  };
}

export function dueLabel(
  days: number,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
) {
  if (days === -1) return t("pay.overdueOne");
  if (days < 0) return t("pay.overdue", { days: -days });
  if (days === 0) return t("pay.today");
  if (days === 1) return t("pay.tomorrow");
  return t("pay.inDays", { days });
}

/** Darkens a user-chosen colour until white text on it reads at 5.5:1 or better. */
export function faceColor(hex: string) {
  let rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  if (rgb.some(Number.isNaN)) return "#17344f";
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  while (1.05 / (lum(rgb) + 0.05) < 5.5) rgb = rgb.map((v) => Math.floor(v * 0.94));
  return `rgb(${rgb.join(",")})`;
}
