"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { Input } from "@/components/ui/Input";
import { Segmented } from "@/components/ui/Segmented";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { MonthScopePicker } from "@/components/MonthScopePicker";
import { ExpenseRow, listSurface } from "@/components/ExpenseRow";
import { EditExpenseDialog } from "@/components/EditExpenseDialog";
import { Totals } from "@/components/Money";
import { useAddExpenseScreen } from "@/components/AddExpense";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useMonthScope, useTodayMonthKey } from "@/lib/hooks";
import { useCards, usePeople, useExpenses } from "@/lib/data";
import { cn, expensesInScope } from "@/lib/utils";
import type { CurrencyTotals } from "@/lib/aggregates";
import type { Expense } from "@/lib/types";
import { Receipt, Search, SlidersHorizontal } from "lucide-react";

type StatusFilter = "all" | "unpaid" | "paid";

export default function ExpensesPage() {
  return (
    <Suspense fallback={null}>
      <ExpensesContent />
    </Suspense>
  );
}

function ExpensesContent() {
  const { user, profile } = useAuth();
  const { t, tc } = useLanguage();
  const searchParams = useSearchParams();
  const { cards } = useCards(user?.uid);
  const { people } = usePeople(user?.uid);
  const { expenses, loading } = useExpenses(user?.uid);

  const [cardFilter, setCardFilter] = useState(searchParams.get("card") ?? "all");
  const [personFilter, setPersonFilter] = useState(searchParams.get("person") ?? "all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const hasMonthParams = searchParams.has("scope") || searchParams.has("month");
  const monthScope = useMonthScope(
    hasMonthParams
      ? {
          scope: searchParams.get("scope") === "all" ? "all" : "month",
          monthKey: searchParams.get("month"),
        }
      : undefined,
    "monthScope:expenses"
  );
  const { scope, monthKey, goToMonth } = monthScope;
  const todayMonthKey = useTodayMonthKey();
  useAddExpenseScreen(cardFilter !== "all" ? cardFilter : undefined, goToMonth);

  // "All" means "today onward", as on the other screens.
  const scoped = expensesInScope(expenses, scope, monthKey, todayMonthKey);
  const filtered = scoped.filter((e) => {
    if (cardFilter !== "all" && e.cardId !== cardFilter) return false;
    if (personFilter === "me" && !e.forSelf) return false;
    if (personFilter !== "all" && personFilter !== "me" && e.personId !== personFilter) return false;
    if (statusFilter === "unpaid" && e.paid) return false;
    if (statusFilter === "paid" && !e.paid) return false;
    if (search && !e.description.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const activeFilters = [search !== "", cardFilter !== "all", personFilter !== "all"].filter(Boolean).length;
  const totals: CurrencyTotals = {};
  for (const e of filtered) totals[e.currency] = (totals[e.currency] ?? 0) + e.amount;

  const clear = () => {
    setSearch("");
    setCardFilter("all");
    setPersonFilter("all");
  };

  return (
    <>
      <TopBar title={t("expenses.title")} />

      <main className="flex flex-col gap-3 px-4 pt-4">
        <MonthScopePicker {...monthScope}>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            aria-label={t("filters.button")}
            className={cn(
              "relative flex w-12 shrink-0 items-center justify-center rounded-2xl",
              activeFilters || filtersOpen ? "bg-brand text-on-brand" : "bg-surface text-muted"
            )}
          >
            <SlidersHorizontal className="h-5 w-5" />
            {activeFilters > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-xs font-bold text-canvas">
                {activeFilters}
              </span>
            )}
          </button>
        </MonthScopePicker>

        {filtersOpen && (
          <div className="flex flex-col gap-3 rounded-2xl bg-surface p-3">
            <Input
              type="search"
              enterKeyHint="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("expenses.searchPlaceholder")}
              aria-label={t("expenses.searchPlaceholder")}
            />
            <div className="flex flex-wrap gap-2">
              <Chip selected={cardFilter === "all"} onClick={() => setCardFilter("all")}>{t("expenses.allCards")}</Chip>
              {cards.map((c) => (
                <Chip key={c.id} selected={cardFilter === c.id} onClick={() => setCardFilter(c.id)}>{c.name}</Chip>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-line pt-3">
              <Chip selected={personFilter === "all"} onClick={() => setPersonFilter("all")}>{t("expenses.everyone")}</Chip>
              <Chip selected={personFilter === "me"} onClick={() => setPersonFilter("me")}>{t("expenses.meOnly")}</Chip>
              {people.filter((p) => !p.inactive || p.id === personFilter).map((p) => (
                <Chip key={p.id} selected={personFilter === p.id} onClick={() => setPersonFilter(p.id)}>{p.name}</Chip>
              ))}
            </div>
            {activeFilters > 0 && (
              <button type="button" onClick={clear} className="min-h-11 self-start text-sm font-semibold text-brand">
                {t("filters.clear")}
              </button>
            )}
          </div>
        )}

        <Segmented
          label={t("filters.status")}
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: t("common.filterAll") },
            { value: "unpaid", label: t("common.filterUnpaid") },
            { value: "paid", label: t("common.filterPaid") },
          ]}
        />

        {filtered.length > 0 && (
          <div className="flex items-end justify-between gap-3 px-1 pt-1">
            <p className="text-sm text-muted">{tc("people.expenseCount", filtered.length)}</p>
            <p className="text-right font-display text-2xl font-bold leading-tight">
              <Totals totals={totals} fallback={profile?.defaultCurrency} />
            </p>
          </div>
        )}

        {loading ? null : expenses.length === 0 ? (
          <EmptyState icon={Receipt} title={t("expenses.emptyTitle")} description={t("expenses.emptyDesc")} />
        ) : filtered.length === 0 && scoped.length === 0 && !activeFilters && statusFilter === "all" ? (
          <EmptyState icon={Receipt} title={t("expenses.noneThisMonth")} description={t("expenses.noneThisMonthDesc")} />
        ) : filtered.length === 0 ? (
          <EmptyState icon={Search} title={t("expenses.noMatchesTitle")} description={t("expenses.noMatchesDesc")} />
        ) : (
          <div className={listSurface}>
            {filtered.map((e) => (
              <ExpenseRow
                key={e.id}
                expense={e}
                meta={`${people.find((p) => p.id === e.personId)?.name.split(" ")[0] ?? t("expenses.you")}, ${e.cardName}`}
                onEdit={setEditing}
              />
            ))}
          </div>
        )}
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
