"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useCards, usePeople, useExpenses, updatePerson } from "@/lib/data";
import { personTotals, groupByMonth, groupByDueDay } from "@/lib/aggregates";
import { useMonthScope, useTodayMonthKey } from "@/lib/hooks";
import { cn, currencyList, expensesInScope, formatCurrency, formatMonthYear, initials, totalsByCurrency } from "@/lib/utils";
import { Sheet, SheetFooter } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { Segmented } from "@/components/ui/Segmented";
import { BackBar, iconButton } from "@/components/TopBar";
import { ExpenseRow } from "@/components/ExpenseRow";
import { Totals } from "@/components/Money";
import { faceColor } from "@/components/cycle";
import { MonthScopePicker } from "@/components/MonthScopePicker";
import { EditExpenseDialog } from "@/components/EditExpenseDialog";
import { DeletePersonDialog } from "@/components/DeletePersonDialog";
import { PERSON_COLORS } from "@/lib/types";
import type { Card, Expense, Person } from "@/lib/types";
import { exportPersonStatement } from "@/lib/pdf";
import { Pencil, Trash2, Receipt, FileDown, Link2 } from "lucide-react";

type Filter = "all" | "unpaid" | "paid";

export default function PersonDetailPage() {
  return (
    <Suspense fallback={null}>
      <PersonDetail />
    </Suspense>
  );
}

function PersonDetail() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const { user, profile } = useAuth();
  const { t, language } = useLanguage();
  const { people, loading } = usePeople(user?.uid);
  const { cards } = useCards(user?.uid);
  const { expenses } = useExpenses(user?.uid);
  const [filter, setFilter] = useState<Filter>("all");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const monthScope = useMonthScope(undefined, "monthScope:people-detail");
  const todayMonthKey = useTodayMonthKey();

  const person = people.find((p) => p.id === id);
  const { expenses: all } = useMemo(() => personTotals(id, expenses), [id, expenses]);

  // "All" means "today onward," not the full history.
  const monthScoped = expensesInScope(all, monthScope.scope, monthScope.monthKey, todayMonthKey);
  const owed = monthScoped.filter((e) => !e.paid).reduce((sum, e) => sum + e.amount, 0);
  const paidExpenses = monthScoped.filter((e) => e.paid);

  const filtered = monthScoped.filter((e) => {
    if (filter === "unpaid") return !e.paid;
    if (filter === "paid") return e.paid;
    return true;
  });
  const monthGroups = monthScope.scope === "all" ? groupByMonth(filtered) : null;

  const filterLabels: Record<Filter, string> = {
    all: t("common.filterAll"),
    unpaid: t("common.filterUnpaid"),
    paid: t("common.filterPaid"),
  };

  if (!person) {
    return (
      <>
        <BackBar href="/people" label={t("peopleDetail.back")} />
        {!loading && <p className="px-4 pt-4 text-muted">{t("peopleDetail.notFound")}</p>}
      </>
    );
  }

  const fallback = profile?.defaultCurrency ?? "USD";
  const exportPdf = () =>
    exportPersonStatement(
      person,
      filtered,
      cards,
      profile?.name ?? "",
      language,
      monthScope.scope === "month"
        ? formatMonthYear(monthScope.monthKey ?? todayMonthKey ?? new Date().toISOString().slice(0, 7), language)
        : undefined
    );

  return (
    <>
      <BackBar href="/people" label={t("peopleDetail.back")}>
        <button type="button" onClick={exportPdf} disabled={filtered.length === 0} aria-label={t("peopleDetail.exportPdf")} className={iconButton}>
          <FileDown className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => setEditOpen(true)} aria-label={t("personForm.editTitle")} className={iconButton}>
          <Pencil className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => setDeleteOpen(true)} aria-label={t("peopleDetail.deleteTitle")} className={iconButton}>
          <Trash2 className="h-5 w-5" />
        </button>
      </BackBar>

      <main className="flex flex-col gap-3 px-4 pt-1">
        <div className="flex items-center gap-3">
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white"
            style={{ backgroundColor: faceColor(person.color) }}
          >
            {initials(person.name)}
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-bold">{person.name}</h1>
            {person.linkedUserId && (
              <p className="flex items-center gap-1 text-sm font-semibold text-paid">
                <Link2 className="h-4 w-4" aria-hidden="true" /> {t("peopleDetail.linked")}
              </p>
            )}
            {person.inactive && <p className="text-sm text-muted">{t("people.inactiveStatus")}</p>}
          </div>
        </div>

        <MonthScopePicker {...monthScope} />

        <dl className="flex justify-between gap-3 rounded-2xl bg-surface p-4">
          <div>
            <dt className="text-sm text-muted">{t("peopleDetail.unpaid")}</dt>
            <dd className={cn("font-display text-3xl font-bold", owed > 0 && "text-due")}><Totals totals={totalsByCurrency(monthScoped.filter((e) => !e.paid))} fallback={fallback} /></dd>
          </div>
          <div className="text-right">
            <dt className="text-sm text-muted">{t("peopleDetail.paidLabel")}</dt>
            <dd className="font-display text-xl font-bold text-paid"><Totals totals={totalsByCurrency(paidExpenses)} fallback={fallback} /></dd>
          </div>
        </dl>

        <Segmented
          label={t("filters.status")}
          value={filter}
          onChange={setFilter}
          options={(["all", "unpaid", "paid"] as Filter[]).map((f) => ({ value: f, label: filterLabels[f] }))}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={t("peopleDetail.emptyTitle")}
            description={
              filter === "all"
                ? t("peopleDetail.emptyDescAll", { name: person.name })
                : t("peopleDetail.emptyDescFiltered", { filter: filterLabels[filter], name: person.name })
            }
          />
        ) : monthGroups ? (
          monthGroups.map((mg) => (
            <div key={mg.monthKey} className="flex flex-col gap-2">
              <div className="flex items-center justify-between px-1 pt-2">
                <h2 className="font-display text-lg font-bold">{formatMonthYear(mg.monthKey, language)}</h2>
                <p className="font-display font-bold">{currencyList(mg.expenses)}</p>
              </div>
              <DueDayGroups expenses={mg.expenses} cards={cards} onEdit={setEditingExpense} />
            </div>
          ))
        ) : (
          <DueDayGroups expenses={filtered} cards={cards} onEdit={setEditingExpense} />
        )}
      </main>

      <EditPersonSheet open={editOpen} onClose={() => setEditOpen(false)} person={person} unpaid={all.filter((e) => !e.paid)} />
      <EditExpenseDialog
        expense={editingExpense}
        allExpenses={expenses}
        cards={cards}
        people={people}
        onClose={() => setEditingExpense(null)}
      />
      <DeletePersonDialog
        person={deleteOpen ? person : null}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => router.push("/people")}
      />
    </>
  );
}

/** Groups by the card's due day, then by card, with a subtotal per due day when it spans several cards. */
function DueDayGroups({
  expenses,
  cards,
  onEdit,
}: {
  expenses: Expense[];
  cards: Card[];
  onEdit: (e: Expense) => void;
}) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col gap-3">
      {groupByDueDay(expenses, cards).map((dg) => (
        <div key={dg.dueDay ?? "none"} className="overflow-hidden rounded-2xl bg-surface">
          <div className="flex items-center justify-between gap-3 bg-sunken px-4 py-2.5 font-bold">
            <p>{dg.dueDay !== null ? t("cards.dueOnDay", { day: dg.dueDay }) : t("peopleDetail.noDueDay")}</p>
            <p className="text-right font-display">
              <Totals totals={dg.total} />
            </p>
          </div>
          {dg.cardGroups.map((cg) => (
            <div key={cg.cardId} className="border-t border-line">
              <div className="flex items-center justify-between px-4 pt-2 text-sm text-muted">
                <p>{cg.cardName}</p>
                {dg.cardGroups.length > 1 && <p>{formatCurrency(cg.total, cg.expenses[0]?.currency)}</p>}
              </div>
              <div className="divide-y divide-line">
                {cg.expenses.map((e) => (
                  <ExpenseRow key={e.id} expense={e} onEdit={onEdit} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function EditPersonSheet({
  open,
  onClose,
  person,
  unpaid,
}: {
  open: boolean;
  onClose: () => void;
  person: Person;
  /** Everything they still owe, in any month. */
  unpaid: Expense[];
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(person.name);
  const [inviteEmail, setInviteEmail] = useState(person.inviteEmail ?? "");
  const [color, setColor] = useState(person.color);
  const [usesCards, setUsesCards] = useState(!person.inactive);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await updatePerson(person.id, {
        name: name.trim(),
        color,
        inviteEmail: inviteEmail.trim().toLowerCase() || null,
        inactive: !usesCards,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("personForm.editTitle")}
      preventClose={saving}
    >
      <form key={person.id} onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label={t("personForm.name")} htmlFor="editName">
          <Input id="editName" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t("personForm.email")} htmlFor="editInviteEmail">
          <Input
            id="editInviteEmail"
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder={t("personForm.emailPlaceholder")}
          />
        </Field>
        <Field label={t("personForm.color")} htmlFor="editColor">
          <div className="flex flex-wrap gap-2">
            {PERSON_COLORS.map((c, i) => (
              <button
                type="button"
                key={c}
                onClick={() => setColor(c)}
                className={`h-11 w-11 rounded-full ring-offset-2 ring-offset-surface ${color === c ? "ring-2 ring-ink" : ""}`}
                style={{ backgroundColor: faceColor(c) }}
                aria-label={t("common.colorN", { n: i + 1 })}
                aria-pressed={color === c}
              />
            ))}
          </div>
        </Field>
        <div className="rounded-xl border border-line px-3.5 py-3">
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span className="text-base font-semibold">{t("personForm.usesCards")}</span>
            <input
              type="checkbox"
              checked={usesCards}
              onChange={(e) => setUsesCards(e.target.checked)}
              aria-describedby="usesCardsHint"
              className="h-6 w-6 shrink-0 accent-[var(--brand)]"
            />
          </label>
          <p id="usesCardsHint" className="text-sm text-muted">{t("personForm.usesCardsHint")}</p>
          {!usesCards && unpaid.length > 0 && (
            <p role="status" className="mt-2 rounded-lg bg-due-soft px-3 py-2 text-sm font-semibold text-due">
              {t("personForm.stillOwes", { amount: currencyList(unpaid) })}
            </p>
          )}
        </div>
        <SheetFooter>
          <Button type="submit" loading={saving} className="w-full">
            {t("personForm.saveChanges")}
          </Button>
        </SheetFooter>
      </form>
    </Sheet>
  );
}
