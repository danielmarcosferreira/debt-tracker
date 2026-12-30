"use client";

import { useState } from "react";
import { Sheet, SheetFooter } from "./ui/Sheet";
import { DeleteExpenseDialog } from "./DeleteExpenseDialog";
import { AmountField, CardChoice, CategoryChoice, ME, PeopleChoice } from "./ExpenseFields";
import { Trash2 } from "lucide-react";
import { Button } from "./ui/Button";
import { Field, Input } from "./ui/Input";
import { useLanguage } from "@/lib/language-context";
import { invoiceMonthFor } from "@/lib/billing";
import { InvoicePicker } from "./InvoicePicker";
import { addMonthsToKey, billingMonth, cn, monthDiff, newId, shiftInstallmentDate } from "@/lib/utils";
import { saveExpenseWrites } from "@/lib/data";
import { otherCharges, planExpenseWrites, sharesOf, sumAmounts, type ChargeEdit } from "@/lib/split";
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
  // The form edits the whole charge, whoever's part was tapped.
  const shares = sharesOf(expense, allExpenses);
  const [originalPeople] = useState(() =>
    shares
      .map((s) => s.personId ?? ME)
      .sort((a, b) => Number(b === ME) - Number(a === ME) || a.localeCompare(b))
  );
  const [amount, setAmount] = useState(() => sumAmounts(shares).toString());
  const [date, setDate] = useState(expense.date);
  const [cardId, setCardId] = useState(expense.cardId);
  const [personIds, setPersonIds] = useState(originalPeople);
  const [category, setCategory] = useState<Category>(expense.category);
  const [pickedMode, setMode] = useState<"only" | "future" | null>(null);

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
  // Every OTHER installment, past or future — rescheduled together when this
  // installment's date changes.
  const others = otherCharges(expense, allExpenses);
  const future = others.filter((c) => c[0].installment!.index > (installment?.index ?? 0));
  const hasFuture = future.length > 0;
  // Sharing a purchase is nearly always about what's still to come, so a
  // change of people applies to later installments unless told otherwise.
  const peopleChanged =
    personIds.length !== originalPeople.length || personIds.some((id) => !originalPeople.includes(id));
  const mode = hasFuture ? (pickedMode ?? (peopleChanged ? "future" : "only")) : "only";

  const invoiceDelta = monthDiff(billingMonth(expense), invoiceMonth);
  const dateChanged = !!date && date !== expense.date;
  /** Where another installment ends up: a new date moves the whole plan, a new invoice alone only what's being edited. */
  const moved = (other: Expense): { date: string; invoiceMonth?: string } => {
    if (!dateChanged && invoiceDelta === 0) return { date: other.date, invoiceMonth: other.invoiceMonth };
    return {
      date: dateChanged
        ? shiftInstallmentDate(
            other.date,
            monthDiff(expense.date.slice(0, 7), date.slice(0, 7)),
            Number(date.slice(8, 10))
          )
        : other.date,
      invoiceMonth: addMonthsToKey(billingMonth(other), invoiceDelta),
    };
  };
  const edited: ChargeEdit[] = [
    { shares, date, invoiceMonth },
    ...(mode === "future" ? future.map((c) => ({ shares: c, ...moved(c[0]) })) : []),
  ];
  const plan = () =>
    planExpenseWrites(
      edited,
      {
        description: description.trim(),
        amount: Number(amount),
        cardId,
        cardName: selectedCard?.name ?? expense.cardName,
        currency: selectedCard?.currency ?? expense.currency,
        category,
      },
      personIds.map((id) => ({
        personId: id || null,
        linkedUserId: people.find((p) => p.id === id)?.linkedUserId ?? null,
      })),
      newId
    );
  const preview = peopleChanged ? plan() : null;
  const losesPaid = !!preview?.deletes.some((e) => e.paid);
  const addsToPaid = !!preview?.creates.length && edited.some((c) => c.shares.some((e) => e.paid));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !amount || !selectedCard) return;
    setSaving(true);
    try {
      const shifts = dateChanged
        ? others
            .filter((c) => !edited.some((x) => x.shares === c))
            .flat()
            .map((other) => ({
              id: other.id,
              date: moved(other).date,
              invoiceMonth: addMonthsToKey(billingMonth(other), invoiceDelta),
            }))
        : [];
      await saveExpenseWrites(plan(), shifts);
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
      {others.length > 0 && <p className="-mt-2 text-sm text-muted">{t("editExpense.dateShiftHint")}</p>}
      {selectedCard && date && (
        <InvoicePicker card={selectedCard} value={invoiceMonth} suggested={autoInvoice} onChange={setPickedInvoice} />
      )}
      <PeopleChoice
        people={people}
        value={personIds}
        onChange={setPersonIds}
        keepIds={originalPeople}
        total={Number(amount)}
        currency={selectedCard?.currency ?? expense.currency}
        note={
          <>
            {addsToPaid && <p className="text-sm text-muted">{t("split.newUnpaid")}</p>}
            {losesPaid && (
              <p role="status" className="rounded-lg bg-due-soft px-3 py-2 text-sm font-semibold text-due">
                {t("split.losesPaid")}
              </p>
            )}
          </>
        }
      />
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
