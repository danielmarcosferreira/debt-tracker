"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Segmented } from "@/components/ui/Segmented";
import { CardFormSheet } from "@/components/CardFormSheet";
import { CardThumb } from "@/components/CardFace";
import { CardWithLimit } from "@/components/CardLimit";
import { listSurface } from "@/components/ExpenseRow";
import { MonthSwitcher } from "@/components/MonthScopePicker";
import { Totals } from "@/components/Money";
import { dueLabel } from "@/components/cycle";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useCards, useExpenses } from "@/lib/data";
import { useMonthScope, useTodayMonthKey } from "@/lib/hooks";
import { cardBalance, cardTotalsInScope, type CardMonthTotal, type CurrencyTotals } from "@/lib/aggregates";
import { cn, expensesInScope, formatCurrency } from "@/lib/utils";
import { CreditCard, Plus } from "lucide-react";

const DUE_ALERT_WINDOW_DAYS = 5;

function DueInfo({ entry }: { entry: CardMonthTotal }) {
  const { t } = useLanguage();
  if (entry.paid) return <span className="font-semibold text-paid">{t("cards.invoicePaid")}</span>;
  if (entry.daysUntil === null || !entry.card.dueDay) return null;
  if (!entry.overdue && entry.daysUntil > DUE_ALERT_WINDOW_DAYS) {
    return <span>{t("cards.dueOnDay", { day: entry.card.dueDay })}</span>;
  }
  return (
    <span className={cn("font-semibold", entry.overdue ? "text-overdue" : "text-due")}>
      {dueLabel(entry.daysUntil, t)}
    </span>
  );
}

export default function CardsPage() {
  const { user, profile } = useAuth();
  const { t, tc } = useLanguage();
  const { cards, loading } = useCards(user?.uid);
  const { expenses } = useExpenses(user?.uid);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showAllInvoices, setShowAllInvoices] = useState(false);
  const [tab, setTab] = useState<"cards" | "invoices">("cards");

  const paymentsScope = useMonthScope(undefined, "monthScope:cards");
  const todayMonthKey = useTodayMonthKey();
  const scopedExpenses = useMemo(
    () => expensesInScope(expenses, "month", paymentsScope.monthKey, todayMonthKey),
    [expenses, paymentsScope.monthKey, todayMonthKey]
  );
  const monthlyTotals = useMemo(
    () => cardTotalsInScope(cards, scopedExpenses, paymentsScope.monthKey, showAllInvoices),
    [cards, scopedExpenses, paymentsScope.monthKey, showAllInvoices]
  );

  const limitTotals = useMemo(() => {
    const totals: CurrencyTotals = {};
    for (const c of cards) {
      if (!c.limit) continue;
      totals[c.currency] = (totals[c.currency] ?? 0) + c.limit;
    }
    return totals;
  }, [cards]);

  const availableTotals = useMemo(() => {
    const totals: CurrencyTotals = {};
    for (const c of cards) {
      if (!c.limit) continue;
      totals[c.currency] = (totals[c.currency] ?? 0) + Math.max(0, c.limit - cardBalance(c.id, expenses));
    }
    return totals;
  }, [cards, expenses]);

  const currency = profile?.defaultCurrency ?? "USD";

  return (
    <>
      <TopBar title={t("cards.title")} subtitle={tc("cards.count", cards.length)} />

      <main className="flex flex-col gap-4 px-4 pt-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "cards", label: t("cards.tabCards") },
            { value: "invoices", label: t("cards.tabInvoices") },
          ]}
        />

        {tab === "cards" ? (
          <>
            {!loading && cards.length === 0 && (
              <EmptyState icon={CreditCard} title={t("cards.emptyTitle")} description={t("cards.emptyDesc")} />
            )}
            {cards.map((card) => (
              <CardWithLimit key={card.id} card={card} expenses={expenses} href={`/cards/detail?id=${card.id}`} />
            ))}
            <Button onClick={() => setSheetOpen(true)} variant="secondary" className="w-full">
              <Plus className="h-5 w-5" /> {t("cards.addCard")}
            </Button>
            {Object.keys(limitTotals).length > 0 && (
              <dl className={listSurface}>
                {(
                  [
                    [t("cards.totalAvailable"), availableTotals],
                    [t("cards.totalLimit"), limitTotals],
                  ] as const
                ).map(([label, totals]) => (
                  <div key={label} className="flex items-center justify-between gap-3 px-4 py-3">
                    <dt className="text-muted">{label}</dt>
                    <dd className="text-right font-display font-bold">
                      <Totals totals={totals} fallback={currency} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </>
        ) : (
          <section className="flex flex-col gap-3">
            <div className="flex">
              <MonthSwitcher {...paymentsScope} />
            </div>
            <Segmented
              value={showAllInvoices ? "all" : "pending"}
              onChange={(v) => setShowAllInvoices(v === "all")}
              options={[
                { value: "pending", label: t("cards.invoicesPending") },
                { value: "all", label: t("cards.invoicesAll") },
              ]}
            />
            {monthlyTotals.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title={t("cards.monthlyPaymentsEmptyTitle")}
                description={t("cards.monthlyPaymentsEmptyDesc")}
              />
            ) : (
              <div className={listSurface}>
                {monthlyTotals.map((entry) => (
                  <Link
                    key={entry.card.id}
                    href={`/cards/detail?id=${entry.card.id}${paymentsScope.monthKey ? `&month=${paymentsScope.monthKey}` : ""}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3"
                  >
                    <CardThumb color={entry.card.color} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{entry.card.name}</span>
                      <span className="flex flex-wrap gap-x-2 text-sm text-muted">
                        <span>{tc("cards.paymentCount", entry.count)}</span>
                        <DueInfo entry={entry} />
                      </span>
                    </span>
                    <span className={cn("shrink-0 font-display font-bold", entry.paid && "text-muted")}>
                      {formatCurrency(entry.total, entry.card.currency)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <CardFormSheet open={sheetOpen} onClose={() => setSheetOpen(false)} editing={null} />
    </>
  );
}
