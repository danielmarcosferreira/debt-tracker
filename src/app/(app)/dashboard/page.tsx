"use client";

import Link from "next/link";
import { useState } from "react";
import { TopBar } from "@/components/TopBar";
import { MonthScopePicker } from "@/components/MonthScopePicker";
import { CardFace, CardThumb } from "@/components/CardFace";
import { ExpenseRow, listSurface } from "@/components/ExpenseRow";
import { EditExpenseDialog } from "@/components/EditExpenseDialog";
import { Totals } from "@/components/Money";
import { useAddExpense } from "@/components/AddExpense";
import { dueLabel, invoiceTotal, monthName, shortDate } from "@/components/cycle";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useMonthScope, useTodayMonthKey } from "@/lib/hooks";
import { useCards, usePeople, useExpenses, useMyDebts } from "@/lib/data";
import { myUnpaidTotals, owedToMeTotals, upcomingDueDates, debtsByOwner, type CurrencyTotals } from "@/lib/aggregates";
import { cn, currencyList, expensesInScope, formatCurrency } from "@/lib/utils";
import { ChevronRight, CheckCircle2, CreditCard, Receipt } from "lucide-react";
import type { CurrencyCode, Expense } from "@/lib/types";

export default function DashboardPage() {
  const { user, profile } = useAuth();
  const { t, tc, language } = useLanguage();
  const { cards, loading: cardsLoading } = useCards(user?.uid);
  const { people } = usePeople(user?.uid);
  const { expenses } = useExpenses(user?.uid);
  const { expenses: myDebtExpenses } = useMyDebts(user?.uid);
  const monthScope = useMonthScope(undefined, "monthScope:dashboard");
  const { scope, monthKey } = monthScope;
  const todayMonthKey = useTodayMonthKey();
  const { openAddExpense } = useAddExpense();
  const [editing, setEditing] = useState<Expense | null>(null);

  // Debt totals respect the month/all picker ("all" means today onward);
  // invoices to pay, cards and recent activity always show the current state.
  const scopedExpenses = expensesInScope(expenses, scope, monthKey, todayMonthKey);
  const scopedMyDebtExpenses = expensesInScope(myDebtExpenses, scope, monthKey, todayMonthKey);
  const [next, ...later] = upcomingDueDates(cards, expenses, Number.POSITIVE_INFINITY);
  const owedGroups = debtsByOwner(scopedMyDebtExpenses).filter((g) => g.unpaidTotal > 0);
  const owedElsewhereTotal = owedGroups.reduce((sum, g) => sum + g.unpaidTotal, 0);
  const firstName = profile?.name?.split(" ")[0] ?? user?.displayName?.split(" ")[0];

  // Sorted by when it was entered, so future installments don't bury new entries.
  const recent = [...expenses].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
  const currency = profile?.defaultCurrency ?? "USD";
  const monthQuery = scope === "all" ? "scope=all" : monthKey ? `month=${monthKey}` : "";
  const query = monthQuery ? `?${monthQuery}` : "";

  const debtors = new Set(scopedExpenses.filter((e) => !e.forSelf && !e.paid).map((e) => e.personId));

  const balances = [
    {
      href: `/i-owe${query}`,
      title: t("nav.iOwe"),
      hint: t("dashboard.notPaid"),
      totals: myUnpaidTotals(scopedExpenses),
      tone: "bg-owe text-on-owe",
    },
    {
      href: `/expenses${query}`,
      title: t("dashboard.othersOwe"),
      hint: tc("dashboard.byPeople", debtors.size),
      totals: owedToMeTotals(scopedExpenses),
      tone: "bg-owed text-on-owed",
    },
  ];

  return (
    <>
      <TopBar title={firstName ? t("dashboard.greeting", { name: firstName }) : t("dashboard.title")} />

      <main className="flex flex-col gap-6 px-4 pt-4">
        <section className="flex flex-col gap-3">
          <MonthScopePicker {...monthScope} />
          <div className="grid grid-cols-2 gap-3">
            {balances.map((b) => (
              <Link
                key={b.href}
                href={b.href}
                className={cn("@container flex min-h-40 flex-col rounded-2xl p-3.5 active:scale-[0.98]", b.tone)}
              >
                <span className="flex items-center justify-between gap-2 text-base font-bold">
                  {b.title}
                  <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                </span>
                <span className={cn("my-auto py-3 font-display font-bold leading-tight", amountSize(b.totals))}>
                  <Totals totals={b.totals} fallback={currency} />
                </span>
                <span className="text-sm">{b.hint}</span>
              </Link>
            ))}
          </div>
          {owedElsewhereTotal > 0 && (
            <Link href="/owed-elsewhere" className="flex min-h-16 items-center gap-3 rounded-2xl bg-due-soft px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {t("dashboard.oweElsewhere", { amount: currencyList(scopedMyDebtExpenses.filter((e) => !e.paid)) })}
                </span>
                <span className="block text-sm text-muted">{tc("dashboard.toPeopleLinked", owedGroups.length)}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
            </Link>
          )}
        </section>

        {next ? (
          <section aria-labelledby="pay-next">
            <h2 id="pay-next" className="mb-2 font-display text-lg font-bold">{t("pay.next")}</h2>
            <div className={listSurface}>
              <Link href={`/cards/detail?id=${next.card.id}&month=${next.monthKey}`} className="block p-4">
                <div className="flex items-center gap-3">
                  <CardThumb color={next.card.color} />
                  <p className="min-w-0 flex-1 truncate font-semibold">{next.card.name}</p>
                  <ChevronRight className="h-5 w-5 text-muted" aria-hidden="true" />
                </div>
                <p className="mt-3 font-display text-3xl font-bold leading-none">
                  {formatCurrency(invoiceTotal(next.card.id, next.monthKey, expenses), next.card.currency)}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-sm font-bold",
                      next.overdue ? "bg-overdue-soft text-overdue" : "bg-due-soft text-due"
                    )}
                  >
                    {dueLabel(next.daysUntil, t)}
                  </span>
                  <span className="text-sm text-muted">{t("invoice.due", { date: shortDate(next.dueDate, language) })}</span>
                </div>
              </Link>
              {later.map((d) => (
                <Link
                  key={d.card.id}
                  href={`/cards/detail?id=${d.card.id}&month=${d.monthKey}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-2.5"
                >
                  <CardThumb color={d.card.color} className="h-6 w-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{d.card.name}</span>
                    <span className={cn("block text-sm", d.overdue ? "font-semibold text-overdue" : "text-muted")}>
                      {d.daysUntil <= 5 ? dueLabel(d.daysUntil, t) : t("invoice.due", { date: shortDate(d.dueDate, language) })}
                    </span>
                  </span>
                  <span className="shrink-0 font-display font-bold">
                    {formatCurrency(invoiceTotal(d.card.id, d.monthKey, expenses), d.card.currency)}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : (
          cards.length > 0 && (
            <div className="flex items-center gap-3 rounded-2xl bg-paid-soft p-4">
              <CheckCircle2 className="h-7 w-7 shrink-0 text-paid" aria-hidden="true" />
              <div>
                <p className="font-bold">{t("pay.none")}</p>
                <p className="text-sm text-muted">{t("pay.noneDesc")}</p>
              </div>
            </div>
          )
        )}

        {!cardsLoading && cards.length === 0 && (
          <Link href="/cards" className="flex min-h-20 items-center gap-3 rounded-2xl bg-brand p-4 font-semibold text-on-brand">
            <CreditCard className="h-6 w-6" aria-hidden="true" />
            <span className="flex-1">{t("dashboard.addFirstCard")}</span>
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        )}

        {cards.length > 0 && (
          <section>
            <SectionHead title={t("dashboard.yourCards")} href="/cards" />
            <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-3">
              {cards.map((card) => (
                <CardFace
                  key={card.id}
                  card={card}
                  expenses={expenses}
                  href={`/cards/detail?id=${card.id}`}
                  className={cn("shrink-0 snap-start", cards.length === 1 ? "w-full" : "w-[82%]")}
                />
              ))}
            </div>
          </section>
        )}

        <section>
          <SectionHead title={t("dashboard.recentActivity")} href="/expenses" />
          {recent.length === 0 ? (
            <button
              type="button"
              onClick={openAddExpense}
              className="flex min-h-20 w-full items-center justify-center gap-2 rounded-2xl bg-surface px-4 font-semibold text-brand"
            >
              <Receipt className="h-5 w-5" aria-hidden="true" />
              {t("dashboard.logFirstExpense")}
            </button>
          ) : (
            <div className={listSurface}>
              {recent.map((e) => (
                <ExpenseRow key={e.id} expense={e} meta={`${e.cardName}, ${monthName(e.invoiceMonth ?? e.date.slice(0, 7), language)}`} onEdit={setEditing} />
              ))}
            </div>
          )}
        </section>
      </main>

      <EditExpenseDialog
        expense={editing}
        allExpenses={expenses}
        cards={cards}
        people={people}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

/** Largest size at which the longest amount still fits half the screen on one line. */
function amountSize(totals: CurrencyTotals) {
  const entries = Object.entries(totals) as [CurrencyCode, number][];
  const longest = Math.max(0, ...entries.map(([code, amount]) => formatCurrency(amount, code).length));
  if (longest <= 9) return "text-[clamp(1.375rem,20cqw,2.25rem)]";
  if (longest <= 11) return "text-[clamp(1.25rem,16cqw,1.875rem)]";
  return "text-[clamp(1rem,13cqw,1.5rem)]";
}

function SectionHead({ title, href }: { title: string; href: string }) {
  const { t } = useLanguage();
  return (
    <div className="mb-1 flex items-center justify-between">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      <Link href={href} className="flex min-h-11 items-center px-1 text-sm font-semibold text-brand">
        {t("dashboard.viewAll")}
      </Link>
    </div>
  );
}
