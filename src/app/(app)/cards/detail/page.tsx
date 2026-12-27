"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useCards, usePeople, useExpenses, setCardInvoicePaid, setInvoiceMonths } from "@/lib/data";
import { useMonthScope } from "@/lib/hooks";
import { cardBalance } from "@/lib/aggregates";
import { cn, expensesInMonth, formatCurrency, formatMonthYear } from "@/lib/utils";
import { closingDateForMonth, dueDateForMonth, misplacedExpenses } from "@/lib/billing";
import { CardFormSheet } from "@/components/CardFormSheet";
import { EditExpenseDialog } from "@/components/EditExpenseDialog";
import { DeleteCardDialog } from "@/components/DeleteCardDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { BackBar, iconButton } from "@/components/TopBar";
import { CardWithLimit } from "@/components/CardLimit";
import { ExpenseRow, listSurface } from "@/components/ExpenseRow";
import { MonthScopePicker } from "@/components/MonthScopePicker";
import { useAddExpenseScreen } from "@/components/AddExpense";
import { shortDate } from "@/components/cycle";
import type { Expense } from "@/lib/types";
import { Pencil, Trash2, Receipt, CheckCircle2 } from "lucide-react";

type Filter = "all" | "unpaid" | "paid";

export default function CardDetailPage() {
  return (
    <Suspense fallback={null}>
      <CardDetail />
    </Suspense>
  );
}

function CardDetail() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";
  const initialMonth = searchParams.get("month");
  const monthScope = useMonthScope({
    scope: initialMonth ? "month" : "all",
    monthKey: initialMonth,
  });
  const month = monthScope.monthKey;
  const router = useRouter();
  const { user } = useAuth();
  const { t, tc, language } = useLanguage();
  const { cards, loading } = useCards(user?.uid);
  const { people } = usePeople(user?.uid);
  const { expenses } = useExpenses(user?.uid);
  const [filter, setFilter] = useState<Filter>("all");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [markingMonthPaid, setMarkingMonthPaid] = useState(false);

  const card = cards.find((c) => c.id === id);
  useAddExpenseScreen(id);
  const cardExpenses = expensesInMonth(
    expenses.filter((e) => e.cardId === id),
    month
  )
    // Unpaid first (what still needs to be paid), newest first within each group.
    .sort((a, b) => Number(a.paid) - Number(b.paid) || b.date.localeCompare(a.date));

  const handleMarkMonthPaid = async () => {
    if (!month) return;
    setMarkingMonthPaid(true);
    try {
      await setCardInvoicePaid(id, month, true);
    } finally {
      setMarkingMonthPaid(false);
    }
  };

  const handleUndoMonthPaid = async () => {
    if (!month) return;
    setMarkingMonthPaid(true);
    try {
      await setCardInvoicePaid(id, month, false);
    } finally {
      setMarkingMonthPaid(false);
    }
  };

  const filtered = cardExpenses.filter((e) => {
    if (filter === "unpaid") return !e.paid;
    if (filter === "paid") return e.paid;
    return true;
  });

  const filterLabels: Record<Filter, string> = {
    all: t("common.filterAll"),
    unpaid: t("common.filterUnpaid"),
    paid: t("common.filterPaid"),
  };

  if (!card) {
    return (
      <>
        <BackBar href="/cards" label={t("cardDetail.back")} />
        {!loading && <p className="px-4 pt-4 text-muted">{t("cardDetail.notFound")}</p>}
      </>
    );
  }

  const misplaced = misplacedExpenses(card, expenses);
  const overallBalance = cardBalance(card.id, expenses);
  const invoicePaid = !!month && !!card.paidInvoiceCycles?.includes(month);
  // A whole invoice marked as paid clears the month even if its expenses aren't individually ticked.
  const balance = month ? (invoicePaid ? 0 : cardBalance(card.id, cardExpenses)) : overallBalance;
  const total = cardExpenses.reduce((sum, e) => sum + e.amount, 0);
  const closing = month ? closingDateForMonth(month, card) : null;

  return (
    <>
      <BackBar href="/cards" label={t("cardDetail.back")}>
        <button type="button" onClick={() => setEditOpen(true)} aria-label={t("cards.editAria")} className={iconButton}>
          <Pencil className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => setDeleteOpen(true)} aria-label={t("cards.deleteTitle")} className={iconButton}>
          <Trash2 className="h-5 w-5" />
        </button>
      </BackBar>

      <main className="flex flex-col gap-3 px-4 pt-1">
        <h1 className="sr-only">{card.name}</h1>
        <CardWithLimit card={card} expenses={expenses} />

        {misplaced.length > 0 && (
          <div className="rounded-2xl bg-due-soft p-4">
            <p className="font-bold">{tc("invoice.fixTitle", misplaced.length)}</p>
            <p className="mt-1 text-sm">{t("invoice.fixDesc")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" onClick={() => setInvoiceMonths(misplaced)}>
                {t("invoice.fixAction")}
              </Button>
              {/* Storing the month they're already on settles the question for good. */}
              <Button
                type="button"
                variant="secondary"
                className="bg-surface"
                onClick={() =>
                  setInvoiceMonths(misplaced.map((m) => ({ id: m.id, invoiceMonth: m.currentMonth })))
                }
              >
                {t("invoice.keepAction")}
              </Button>
            </div>
          </div>
        )}

        <MonthScopePicker {...monthScope} />

        {month && cardExpenses.length > 0 && (
          <div className={cn("rounded-2xl p-4", invoicePaid ? "bg-paid-soft" : "bg-surface")}>
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
              <div>
                <p className="text-sm text-muted">{t("cardDetail.invoiceTotal")}</p>
                <p className="font-display text-3xl font-bold">{formatCurrency(total, card.currency)}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted">{t("cardDetail.remainingToPay")}</p>
                <p className={cn("font-display text-xl font-bold", balance === 0 && "text-paid")}>
                  {formatCurrency(balance, card.currency)}
                </p>
              </div>
            </div>
            {card.dueDay && closing && (
              <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted">
                <span>{t("invoice.closes", { date: shortDate(closing, language) })}</span>
                <span>{t("invoice.due", { date: shortDate(dueDateForMonth(month, card.dueDay), language) })}</span>
              </p>
            )}
            {invoicePaid ? (
              <div className="mt-2 flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-bold text-paid">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> {t("cards.invoiceIsPaid")}
                </p>
                <Button type="button" variant="ghost" onClick={handleUndoMonthPaid} disabled={markingMonthPaid}>
                  {t("cardDetail.undoMarkMonthPaid")}
                </Button>
              </div>
            ) : (
              <Button type="button" onClick={handleMarkMonthPaid} loading={markingMonthPaid} className="mt-3 w-full">
                {t("common.markPaid")}
              </Button>
            )}
          </div>
        )}

        <Segmented
          label={t("filters.status")}
          value={filter}
          onChange={setFilter}
          options={(["all", "unpaid", "paid"] as Filter[]).map((f) => ({ value: f, label: filterLabels[f] }))}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={t("cardDetail.emptyTitle")}
            description={
              month
                ? filter === "all"
                  ? t("cardDetail.emptyDescMonth", { month: formatMonthYear(month, language) })
                  : t("cardDetail.emptyDescMonthFiltered", {
                      filter: filterLabels[filter],
                      month: formatMonthYear(month, language),
                    })
                : filter === "all"
                  ? t("cardDetail.emptyDescAll")
                  : t("cardDetail.emptyDescFiltered", { filter: filterLabels[filter] })
            }
          />
        ) : (
          <div className={listSurface}>
            {filtered.map((e) => (
              <ExpenseRow
                key={e.id}
                expense={e}
                meta={people.find((p) => p.id === e.personId)?.name ?? t("expenses.you")}
                onEdit={setEditingExpense}
              />
            ))}
          </div>
        )}
      </main>

      <CardFormSheet open={editOpen} onClose={() => setEditOpen(false)} editing={card} />
      <DeleteCardDialog
        card={deleteOpen ? card : null}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => router.push("/cards")}
      />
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
