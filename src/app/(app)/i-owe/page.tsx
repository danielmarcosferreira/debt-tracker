"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { Segmented } from "@/components/ui/Segmented";
import { MonthScopePicker } from "@/components/MonthScopePicker";
import { EditExpenseDialog } from "@/components/EditExpenseDialog";
import { ExpenseRow, listSurface } from "@/components/ExpenseRow";
import { Totals } from "@/components/Money";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useMonthScope, useTodayMonthKey } from "@/lib/hooks";
import { useCards, usePeople, useExpenses } from "@/lib/data";
import { groupByCard, myUnpaidTotals } from "@/lib/aggregates";
import { expensesInScope, formatCurrency } from "@/lib/utils";
import type { Expense } from "@/lib/types";
import { HandCoins } from "lucide-react";

type Filter = "all" | "unpaid" | "paid";

export default function IOwePage() {
  return (
    <Suspense fallback={null}>
      <IOweContent />
    </Suspense>
  );
}

function IOweContent() {
  const { user, profile } = useAuth();
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const { cards } = useCards(user?.uid);
  const { people } = usePeople(user?.uid);
  const { expenses, loading } = useExpenses(user?.uid);
  const [filter, setFilter] = useState<Filter>("all");
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const hasMonthParams = searchParams.has("scope") || searchParams.has("month");
  const monthScope = useMonthScope(
    hasMonthParams
      ? {
        scope: searchParams.get("scope") === "all" ? "all" : "month",
        monthKey: searchParams.get("month"),
      }
      : undefined,
    "monthScope:i-owe"
  );
  const { scope, monthKey } = monthScope;
  const todayMonthKey = useTodayMonthKey();

  // "I owe" = my own personal expenses on my own cards — not what other
  // people assign to me on their cards (see /owed-elsewhere for that).
  // "All" means "today onward," not the full history.
  const personal = expensesInScope(
    expenses.filter((e) => e.forSelf),
    scope,
    monthKey,
    todayMonthKey
  );
  const totals = myUnpaidTotals(personal);

  const filterLabels: Record<Filter, string> = {
    all: t("common.filterAll"),
    unpaid: t("common.filterUnpaid"),
    paid: t("common.filterPaid"),
  };

  const filtered = personal.filter((e) => {
    if (filter === "unpaid") return !e.paid;
    if (filter === "paid") return e.paid;
    return true;
  });
  const cardGroups = groupByCard(filtered);

  return (
    <>
      <TopBar title={t("iOwe.title")} />

      <main className="flex flex-col gap-3 px-4 pt-1">
        <MonthScopePicker {...monthScope} />
        <div className="px-1">
          <p className="text-sm text-muted">{t("dashboard.notPaid")}</p>
          <p className="font-display text-3xl font-bold">
            <Totals totals={totals} fallback={profile?.defaultCurrency} />
          </p>
        </div>

        {!loading && personal.length === 0 ? (
          <EmptyState icon={HandCoins} title={t("iOwe.emptyTitle")} description={t("iOwe.emptyDesc")} />
        ) : (
          <>
            <Segmented
              label={t("filters.status")}
              value={filter}
              onChange={setFilter}
              options={(["all", "unpaid", "paid"] as Filter[]).map((f) => ({ value: f, label: filterLabels[f] }))}
            />

            {cardGroups.length === 0 ? (
              <EmptyState
                icon={HandCoins}
                title={t("iOwe.emptyTitle")}
                description={t("iOwe.emptyDescFiltered", { filter: filterLabels[filter] })}
              />
            ) : (
              cardGroups.map((cg) => (
                <section key={cg.cardId}>
                  <div className="mb-1.5 flex items-center justify-between px-1">
                    <h2 className="font-bold">{cg.cardName}</h2>
                    <p className="font-display font-bold">{formatCurrency(cg.total, cg.expenses[0]?.currency)}</p>
                  </div>
                  <div className={listSurface}>
                    {cg.expenses.map((e) => (
                      <ExpenseRow key={e.id} expense={e} onEdit={setEditingExpense} />
                    ))}
                  </div>
                </section>
              ))
            )}
          </>
        )}
      </main>

      <EditExpenseDialog
        expense={editingExpense}
        allExpenses={expenses}
        cards={cards}
        people={people}
        onClose={() => setEditingExpense(null)}
      />
    </>
  );
}
