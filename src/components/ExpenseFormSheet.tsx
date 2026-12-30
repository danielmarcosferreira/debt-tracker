"use client";

import { useState } from "react";
import { Sheet, SheetFooter } from "./ui/Sheet";
import { Button } from "./ui/Button";
import { Field, Input } from "./ui/Input";
import { EmptyState } from "./ui/EmptyState";
import { AmountField, CardChoice, CategoryChoice, ME, PeopleChoice } from "./ExpenseFields";
import { InvoicePicker } from "./InvoicePicker";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useCards, usePeople, addExpense } from "@/lib/data";
import { addMonthsToKey, formatCurrency, formatMonthYear, todayISO } from "@/lib/utils";
import { invoiceMonthFor } from "@/lib/billing";
import { CATEGORIES } from "@/lib/types";
import type { Category } from "@/lib/types";
import { CreditCard } from "lucide-react";
import Link from "next/link";

const LAST_CARD_KEY = "expense:lastCard";

function readLastCard() {
  try {
    return localStorage.getItem(LAST_CARD_KEY) ?? "";
  } catch {
    return "";
  }
}

export interface AddedExpense {
  invoiceMonth: string;
  hasCycle: boolean;
}

export function ExpenseFormSheet({
  open,
  onClose,
  onAdded,
  defaultCardId,
}: {
  open: boolean;
  onClose: () => void;
  onAdded: (added: AddedExpense) => void;
  defaultCardId?: string;
}) {
  const { t } = useLanguage();
  const [saving, setSaving] = useState(false);

  return (
    <Sheet open={open} onClose={onClose} title={t("expenses.addExpense")} preventClose={saving}>
      <ExpenseForm
        defaultCardId={defaultCardId}
        saving={saving}
        setSaving={setSaving}
        onClose={onClose}
        onAdded={onAdded}
      />
    </Sheet>
  );
}

function ExpenseForm({
  defaultCardId,
  saving,
  setSaving,
  onClose,
  onAdded,
}: {
  defaultCardId?: string;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  onClose: () => void;
  onAdded: (added: AddedExpense) => void;
}) {
  const { user, profile } = useAuth();
  const { t, language } = useLanguage();
  const { cards, loading } = useCards(user?.uid);
  const { people } = usePeople(user?.uid);

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [chosenCard, setChosenCard] = useState(defaultCardId ?? "");
  const [lastCard] = useState(readLastCard);
  const [personIds, setPersonIds] = useState([ME]);
  const [category, setCategory] = useState<Category>(CATEGORIES[0]);
  const [date, setDate] = useState(todayISO);
  const [installments, setInstallments] = useState(false);
  const [installmentCount, setInstallmentCount] = useState("2");
  const [installmentStart, setInstallmentStart] = useState("1");
  const [error, setError] = useState<"card" | "amount" | null>(null);

  // What was picked, else the card used last time, else the only card there is.
  const selectedCard =
    cards.find((c) => c.id === chosenCard) ??
    cards.find((c) => c.id === lastCard) ??
    (cards.length === 1 ? cards[0] : undefined);
  const cardId = selectedCard?.id ?? "";
  const currency = selectedCard?.currency ?? profile?.defaultCurrency ?? "USD";
  // Follows the card's closing date until the user picks an invoice by hand.
  const [pickedInvoice, setPickedInvoice] = useState<string | null>(null);
  const autoInvoice = invoiceMonthFor(date, selectedCard);
  const invoiceMonth = pickedInvoice ?? autoInvoice;
  const count = Math.max(1, Math.floor(Number(installmentCount)) || 1);
  const start = Math.min(count, Math.max(1, Math.floor(Number(installmentStart)) || 1));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !description.trim()) return;
    if (!amount) return setError("amount");
    if (!selectedCard) return setError("card");
    setSaving(true);
    try {
      await addExpense({
        ownerId: user.uid,
        cardId,
        cardName: selectedCard.name,
        ownerName: profile?.name ?? user.displayName ?? "",
        people: personIds.map((id) => ({
          personId: id || null,
          linkedUserId: people.find((p) => p.id === id)?.linkedUserId ?? null,
        })),
        description: description.trim(),
        amount: Number(amount),
        currency: selectedCard.currency,
        category,
        date,
        invoiceMonth,
        installmentCount: installments ? count : 1,
        installmentStart: installments ? start : undefined,
      });
      try {
        localStorage.setItem(LAST_CARD_KEY, cardId);
      } catch {
        // Remembering the card is optional.
      }
      onClose();
      onAdded({ invoiceMonth, hasCycle: !!selectedCard.dueDay });
    } finally {
      setSaving(false);
    }
  };

  if (!loading && cards.length === 0) {
    return (
      <EmptyState
        icon={CreditCard}
        title={t("expenses.addCardFirstTitle")}
        description={t("expenses.addCardFirstDesc")}
        action={
          <Link href="/cards" onClick={onClose} className="inline-flex min-h-12 items-center rounded-2xl bg-brand px-5 font-semibold text-on-brand">
            {t("cards.addCard")}
          </Link>
        }
      />
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <AmountField
        id="amount"
        autoFocus
        label={installments ? t("expenseForm.amountTotal") : t("expenseForm.amount")}
        value={amount}
        onChange={(v) => {
          setAmount(v);
          setError(null);
        }}
        currency={currency}
      />
      <Field label={t("expenseForm.description")} htmlFor="description">
        <Input
          id="description"
          required
          autoCapitalize="sentences"
          enterKeyHint="done"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t("expenseForm.descriptionPlaceholder")}
        />
      </Field>
      <CardChoice
        cards={cards}
        value={cardId}
        onChange={(id) => {
          setChosenCard(id);
          setPickedInvoice(null);
          setError(null);
        }}
      />
      <Field label={t("expenseForm.date")} htmlFor="date">
        <Input
          id="date"
          type="date"
          required
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setPickedInvoice(null);
          }}
        />
      </Field>
      {selectedCard && date && (
        <InvoicePicker card={selectedCard} value={invoiceMonth} suggested={autoInvoice} onChange={setPickedInvoice} />
      )}
      <CategoryChoice value={category} onChange={setCategory} />

      <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-line px-3.5">
        <span className="text-base font-semibold">{t("expenseForm.splitInstallments")}</span>
        <input
          type="checkbox"
          checked={installments}
          onChange={(e) => setInstallments(e.target.checked)}
          className="h-6 w-6 accent-[var(--brand)]"
        />
      </label>
      {installments && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 items-end gap-3">
            <Field label={t("expenseForm.installmentCount")} htmlFor="installmentCount">
              <Input
                id="installmentCount"
                type="number"
                inputMode="numeric"
                min="2"
                max="60"
                value={installmentCount}
                onChange={(e) => setInstallmentCount(e.target.value)}
                onBlur={() => {
                  // Clamp on blur so typing "10" isn't judged at "1".
                  if (Number(installmentCount) > 0 && Number(installmentStart) > Number(installmentCount)) {
                    setInstallmentStart(installmentCount);
                  }
                }}
              />
            </Field>
            <Field label={t("expenseForm.installmentStart")} htmlFor="installmentStart">
              <Input
                id="installmentStart"
                type="number"
                inputMode="numeric"
                min="1"
                max={installmentCount}
                value={installmentStart}
                onChange={(e) => setInstallmentStart(e.target.value)}
              />
            </Field>
          </div>
          {amount && count > 1 && (
            <div data-testid="installment-preview" className="rounded-xl bg-sunken px-3.5 py-3">
              <p className="font-display text-lg font-bold">
                {/* Same rounding as addExpense. */}
                {t("form.perInstallment", {
                  count: count - start + 1,
                  amount: formatCurrency(Math.round((Number(amount) / count) * 100) / 100, currency),
                })}
              </p>
              <p className="text-sm text-muted">
                {t(start === count ? "form.singleInvoice" : "form.invoiceRange", {
                  first: formatMonthYear(invoiceMonth, language),
                  last: formatMonthYear(addMonthsToKey(invoiceMonth, count - start), language),
                })}
              </p>
            </div>
          )}
          <p className="text-sm text-muted">{t("expenseForm.installmentStartHint")}</p>
          {start > 1 && <p className="text-sm text-muted">{t("expenseForm.dateForInstallmentHint")}</p>}
        </div>
      )}

      <PeopleChoice
        people={people}
        value={personIds}
        onChange={setPersonIds}
        total={Math.round((Number(amount) / (installments ? count : 1)) * 100) / 100}
        currency={currency}
        note={
          installments && personIds.length > 1 ? (
            <p className="text-sm text-muted">{t("split.perInstallment")}</p>
          ) : null
        }
      />

      <SheetFooter>
        <div className="flex w-full flex-col gap-2">
          {error && (
            <p role="alert" className="text-sm font-semibold text-overdue">
              {t(error === "card" ? "form.chooseCard" : "form.enterAmount")}
            </p>
          )}
          <Button type="submit" loading={saving} className="w-full">
            {t("expenseForm.submit")}
          </Button>
        </div>
      </SheetFooter>
    </form>
  );
}
