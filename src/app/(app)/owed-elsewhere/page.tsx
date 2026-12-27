"use client";

import { useState } from "react";
import { BackBar } from "@/components/TopBar";
import { Segmented } from "@/components/ui/Segmented";
import { ExpenseRow } from "@/components/ExpenseRow";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useMyDebts } from "@/lib/data";
import { debtsByOwner, groupByCard } from "@/lib/aggregates";
import { currencyList, formatCurrency } from "@/lib/utils";
import { HandCoins, ChevronDown } from "lucide-react";

type Filter = "all" | "unpaid" | "paid";

export default function OwedElsewherePage() {
  const { user } = useAuth();
  const { t, tc } = useLanguage();
  const { expenses, loading } = useMyDebts(user?.uid);
  const groups = debtsByOwner(expenses);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const unpaidLabel = currencyList(expenses.filter((e) => !e.paid));

  const filterLabels: Record<Filter, string> = {
    all: t("common.filterAll"),
    unpaid: t("common.filterUnpaid"),
    paid: t("common.filterPaid"),
  };

  return (
    <>
      <BackBar href="/dashboard" label={t("owedElsewhere.back")} />

      <main className="flex flex-col gap-3 px-4 pt-1">
        <div>
          <h1 className="font-display text-[1.75rem] font-bold leading-tight">{t("owedElsewhere.title")}</h1>
          <p className="text-sm text-muted">
            {groups.length === 0
              ? t("owedElsewhere.nothingHere")
              : t(groups.length === 1 ? "owedElsewhere.summary_one" : "owedElsewhere.summary", {
                  total: unpaidLabel,
                  count: groups.length,
                })}
          </p>
        </div>

        {!loading && groups.length === 0 ? (
          <EmptyState icon={HandCoins} title={t("owedElsewhere.emptyTitle")} description={t("owedElsewhere.emptyDesc")} />
        ) : (
          <>
            <Segmented
              label={t("filters.status")}
              value={filter}
              onChange={setFilter}
              options={(["all", "unpaid", "paid"] as Filter[]).map((f) => ({ value: f, label: filterLabels[f] }))}
            />
            {groups.map((g) => {
              const ownerId = g.expenses[0]?.ownerId;
              const isOpen = open === ownerId;
              const cardGroups = groupByCard(
                g.expenses.filter((e) => (filter === "unpaid" ? !e.paid : filter === "paid" ? e.paid : true))
              );
              return (
                <div key={ownerId} className="overflow-hidden rounded-2xl bg-surface">
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : ownerId)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-3 p-4 text-left"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand">
                      {g.ownerName?.[0]?.toUpperCase() ?? "?"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{g.ownerName || t("owedElsewhere.someone")}</span>
                      <span className="block text-sm text-muted">
                        {tc("owedElsewhere.unpaidCount", g.expenses.filter((e) => !e.paid).length)}
                      </span>
                    </span>
                    <span className="shrink-0 font-display text-lg font-bold text-due">
                      {currencyList(g.expenses.filter((e) => !e.paid))}
                    </span>
                    <ChevronDown className={`h-5 w-5 shrink-0 text-muted ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                  </button>
                  {isOpen &&
                    cardGroups.map((cg) => (
                      <div key={cg.cardId} className="border-t border-line">
                        <div className="flex items-center justify-between bg-sunken px-4 py-2 text-sm font-bold">
                          <p>{cg.cardName}</p>
                          <p>{formatCurrency(cg.total, cg.expenses[0]?.currency)}</p>
                        </div>
                        <div className="divide-y divide-line">
                          {cg.expenses.map((e) => (
                            <ExpenseRow key={e.id} expense={e} />
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              );
            })}
          </>
        )}
      </main>
    </>
  );
}
