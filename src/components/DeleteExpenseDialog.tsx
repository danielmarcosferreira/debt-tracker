"use client";

import { useState } from "react";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";
import { useLanguage } from "@/lib/language-context";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { deleteExpenses } from "@/lib/data";
import { otherCharges, sharesOf, sumAmounts } from "@/lib/split";
import type { Expense } from "@/lib/types";

interface DeleteExpenseDialogProps {
  /** The expense to delete, or null when the dialog should be closed. */
  expense: Expense | null;
  /** The full set of the owner's expenses, used to find future installments in the same group. */
  allExpenses: Expense[];
  onClose: () => void;
}

export function DeleteExpenseDialog({
  expense,
  allExpenses,
  onClose,
}: DeleteExpenseDialogProps) {
  const { t } = useLanguage();
  // Lifted here (rather than left inside DeleteExpenseForm) so the Sheet can
  // block closing while a delete is in flight.
  const [deleting, setDeleting] = useState(false);

  return (
    <Sheet
      open={!!expense}
      onClose={onClose}
      title={t("deleteExpense.title")}
      preventClose={deleting}
    >
      {expense && (
        <DeleteExpenseForm
          key={expense.id}
          expense={expense}
          allExpenses={allExpenses}
          onClose={onClose}
          deleting={deleting}
          setDeleting={setDeleting}
        />
      )}
    </Sheet>
  );
}

function DeleteExpenseForm({
  expense,
  allExpenses,
  onClose,
  deleting,
  setDeleting,
}: {
  expense: Expense;
  allExpenses: Expense[];
  onClose: () => void;
  deleting: boolean;
  setDeleting: (deleting: boolean) => void;
}) {
  const { t, language } = useLanguage();
  const [mode, setMode] = useState<"only" | "future">("only");

  const installment = expense.installment ?? null;
  // A shared charge goes as a whole; removing just one person is an edit.
  const shares = sharesOf(expense, allExpenses);
  const future = otherCharges(expense, allExpenses).filter(
    (c) => c[0].installment!.index > (installment?.index ?? 0)
  );
  const hasFuture = future.length > 0;

  const onConfirm = async () => {
    setDeleting(true);
    try {
      const charges = hasFuture && mode === "future" ? [shares, ...future] : [shares];
      await deleteExpenses(charges.flat().map((e) => e.id));
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl bg-sunken px-3.5 py-3">
        <p className="text-sm font-medium">
          {expense.description}
          {installment && (
            <span className="ml-1.5 text-xs font-normal text-muted">
              {installment.index}/{installment.count}
            </span>
          )}
        </p>
        <p className="text-xs text-muted">
          {formatDate(expense.date, language)}
          <span className="ml-3 font-semibold">{formatCurrency(sumAmounts(shares), expense.currency)}</span>
        </p>
        {shares.length > 1 && <p className="mt-1 text-sm">{t("split.deleteAll", { count: shares.length })}</p>}
      </div>

      {hasFuture && installment ? (
        <div className="flex flex-col gap-2">
          <RadioOption
            checked={mode === "only"}
            onSelect={() => setMode("only")}
            title={t("deleteExpense.onlyThis")}
            hint={t("deleteExpense.onlyThisHint", {
              index: installment.index,
              count: installment.count,
            })}
          />
          <RadioOption
            checked={mode === "future"}
            onSelect={() => setMode("future")}
            title={t("deleteExpense.thisAndFuture")}
            hint={t("deleteExpense.thisAndFutureHint", {
              index: installment.index,
              count: installment.count,
              remaining: future.length + 1,
            })}
          />
        </div>
      ) : (
        <p className="text-sm text-muted">
          {t("deleteExpense.simpleConfirm")}
        </p>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          variant="secondary"
          className="flex-1"
          disabled={deleting}
          onClick={onClose}
        >
          {t("common.cancel")}
        </Button>
        <Button
          type="button"
          variant="danger"
          className="flex-1"
          loading={deleting}
          onClick={onConfirm}
        >
          {t("deleteExpense.delete")}
        </Button>
      </div>
    </div>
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
