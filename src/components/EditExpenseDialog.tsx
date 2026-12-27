"use client";

import { useState } from "react";
import { Sheet, SheetFooter } from "./ui/Sheet";
import { DeleteExpenseDialog } from "./DeleteExpenseDialog";
import { AmountField, CardChoice, CategoryChoice, PersonChoice } from "./ExpenseFields";
import { Trash2 } from "lucide-react";
import { Button } from "./ui/Button";
import { Field, Input } from "./ui/Input";
import { useLanguage } from "@/lib/language-context";
import { invoiceMonthFor } from "@/lib/billing";
import { InvoicePicker } from "./InvoicePicker";
import { addMonthsToKey, billingMonth, cn, monthDiff, shiftInstallmentDate } from "@/lib/utils";
import { updateExpenseWithScope } from "@/lib/data";
import type { Card, Category, Expense, Person } from "@/lib/types";

interface EditExpenseDialogProps {
  /** The expense to edit, or null when the dialog should be closed. */
  expense: Expense | null;
  /** The full set of the owner's expenses, used to find future installments in the same group. */
  allExpenses: Expense[];
  cards: Card[];
  people: Person[];
  onClose: () => void;
}

export function EditExpenseDialog({
  expense,
  allExpenses,
  cards,
  people,
  onClose,
}: EditExpenseDialogProps) {
  const { t } = useLanguage();
  // Lifted here (rather than left inside EditExpenseForm) so the Sheet can
  // block closing while a save is in flight.
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Expense | null>(null);

  return (
    <>
    <Sheet
      open={!!expense}
      onClose={onClose}
      title={t("editExpense.title")}
      preventClose={saving}
    >
      {expense && (
        <EditExpenseForm
          key={expense.id}
          expense={expense}
          allExpenses={allExpenses}
          cards={cards}
          people={people}
          onClose={onClose}
          saving={saving}
          setSaving={setSaving}
          onDelete={() => {
            setDeleting(expense);
            onClose();
          }}
        />
      )}
    </Sheet>
    <DeleteExpenseDialog expense={deleting} allExpenses={allExpenses} onClose={() => setDeleting(null)} />
    </>
  );
}

function EditExpenseForm({
  expense,
  allExpenses,
  cards,
  people,
  onClose,
  saving,
  setSaving,
  onDelete,
}: {
  onDelete: () => void;
  expense: Expense;
  allExpenses: Expense[];
  cards: Card[];
  people: Person[];
  onClose: () => void;
  saving: boolean;
  setSaving: (saving: boolean) => void;
}) {
  const { t } = useLanguage();
  const [description, setDescription] = useState(expense.description);
  const [amount, setAmount] = useState(expense.amount.toString());
  const [date, setDate] = useState(expense.date);
  const [cardId, setCardId] = useState(expense.cardId);
  const [personId, setPersonId] = useState(expense.personId ?? "");
  const [category, setCategory] = useState<Category>(expense.category);
  const [mode, setMode] = useState<"only" | "future">("only");

  const selectedCard = cards.find((c) => c.id === cardId);
  // Untouched date and card keep the invoice it's already on; changing either
  // re-derives it, unless the user picks an invoice by hand.
  const [pickedInvoice, setPickedInvoice] = useState<string | null>(null);
  const autoInvoice =
    date === expense.date && cardId === expense.cardId
      ? billingMonth(expense)
      : invoiceMonthFor(date, selectedCard);
  const invoiceMonth = pickedInvoice ?? autoInvoice;
  const installment = expense.installment ?? null;
  const future = installment
    ? allExpenses.filter(
        (e) =>
          e.id !== expense.id &&
          e.installment?.groupId === installment.groupId &&
          e.installment.index > installment.index
      )
    : [];
  const hasFuture = future.length > 0;
  // Every OTHER installment in the group, past or future — used to reschedule
  // the whole plan together when this installment's date changes.
  const otherInstallments = installment
    ? allExpenses.filter(
        (e) => e.id !== expense.id && e.installment?.groupId === installment.groupId
      )
    : [];

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !amount || !selectedCard) return;
    setSaving(true);
    try {
      const person = people.find((p) => p.id === personId);
      const invoiceDelta = monthDiff(billingMonth(expense), invoiceMonth);
      // A new date reschedules the whole plan; a new invoice alone only moves
      // later installments, and only when they're part of this edit.
      const dateShifts =
        otherInstallments.length > 0 && date !== expense.date
          ? (() => {
              const oldDate = new Date(expense.date + "T00:00:00");
              const newDate = new Date(date + "T00:00:00");
              const deltaMonths =
                (newDate.getFullYear() - oldDate.getFullYear()) * 12 +
                (newDate.getMonth() - oldDate.getMonth());
              const day = newDate.getDate();
              return otherInstallments.map((other) => ({
                id: other.id,
                date: shiftInstallmentDate(other.date, deltaMonths, day),
                invoiceMonth: addMonthsToKey(billingMonth(other), invoiceDelta),
              }));
            })()
          : invoiceDelta !== 0 && mode === "future"
            ? future.map((other) => ({
                id: other.id,
                date: other.date,
                invoiceMonth: addMonthsToKey(billingMonth(other), invoiceDelta),
              }))
            : [];
      await updateExpenseWithScope(
        expense.id,
        date,
        invoiceMonth,
        {
          description: description.trim(),
          amount: Number(amount),
          cardId,
          cardName: selectedCard.name,
          currency: selectedCard.currency,
          personId: personId || null,
          forSelf: !personId,
          linkedUserId: person?.linkedUserId ?? null,
          category,
        },
        hasFuture && mode === "future" ? future.map((f) => f.id) : [],
        dateShifts
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <AmountField
        id="editAmount"
        label={t("expenseForm.amount")}
        value={amount}
        onChange={setAmount}
        currency={selectedCard?.currency ?? expense.currency}
      />
      <Field label={t("expenseForm.description")} htmlFor="editDescription">
        <Input
          id="editDescription"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <CardChoice
        cards={cards}
        value={cardId}
        onChange={(id) => {
          setCardId(id);
          setPickedInvoice(null);
        }}
      />
      <Field label={t("expenseForm.date")} htmlFor="editDate">
        <Input
          id="editDate"
          type="date"
          required
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setPickedInvoice(null);
          }}
        />
      </Field>
      {otherInstallments.length > 0 && <p className="-mt-2 text-sm text-muted">{t("editExpense.dateShiftHint")}</p>}
      {selectedCard && date && (
        <InvoicePicker card={selectedCard} value={invoiceMonth} suggested={autoInvoice} onChange={setPickedInvoice} />
      )}
      <PersonChoice people={people} value={personId} onChange={setPersonId} keepId={expense.personId} />
      <CategoryChoice value={category} onChange={setCategory} />

      {hasFuture && installment && (
        <div className="flex flex-col gap-2">
          <RadioOption
            checked={mode === "only"}
            onSelect={() => setMode("only")}
            title={t("editExpense.onlyThis")}
            hint={t("editExpense.onlyThisHint", {
              index: installment.index,
              count: installment.count,
            })}
          />
          <RadioOption
            checked={mode === "future"}
            onSelect={() => setMode("future")}
            title={t("editExpense.thisAndFuture")}
            hint={t("editExpense.thisAndFutureHint", {
              index: installment.index,
              count: installment.count,
              remaining: future.length + 1,
            })}
          />
        </div>
      )}

      <SheetFooter>
        <Button type="button" variant="danger" onClick={onDelete} disabled={saving} aria-label={t("form.delete")} className="shrink-0">
          <Trash2 className="h-5 w-5" />
        </Button>
        <Button type="submit" loading={saving} className="flex-1">
          {t("editExpense.save")}
        </Button>
      </SheetFooter>
    </form>
  );
}

function RadioOption({
  checked,
  onSelect,
  title,
  hint,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3",
        checked ? "border-brand bg-brand-soft" : "border-line"
      )}
    >
      <input
        type="radio"
        checked={checked}
        onChange={onSelect}
        className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]"
      />
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
    </label>
  );
}
