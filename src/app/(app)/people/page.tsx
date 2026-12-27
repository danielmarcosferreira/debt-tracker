"use client";

import { useState } from "react";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { usePeople, useExpenses, addPerson } from "@/lib/data";
import { personTotals } from "@/lib/aggregates";
import { cn, currencyList, initials, totalsByCurrency } from "@/lib/utils";
import { faceColor } from "@/components/cycle";
import { Totals } from "@/components/Money";
import { listSurface } from "@/components/ExpenseRow";
import { PERSON_COLORS } from "@/lib/types";
import type { CurrencyCode, Expense, Person } from "@/lib/types";
import { Users, Plus, ChevronRight, Link2 } from "lucide-react";

export default function PeoplePage() {
  const { user, profile } = useAuth();
  const { t, tc } = useLanguage();
  const { people, loading } = usePeople(user?.uid);
  const { expenses } = useExpenses(user?.uid);
  const [sheetOpen, setSheetOpen] = useState(false);
  const active = people.filter((p) => !p.inactive);
  const inactive = people.filter((p) => p.inactive);
  const fallbackCurrency = profile?.defaultCurrency ?? "USD";

  return (
    <>
      <TopBar title={t("people.title")} subtitle={tc("people.count", active.length)} />

      <main className="flex flex-col gap-4 px-4 pt-4">
        {!loading && people.length === 0 && (
          <EmptyState icon={Users} title={t("people.emptyTitle")} description={t("people.emptyDesc")} />
        )}
        {active.length > 0 && <PeopleList people={active} expenses={expenses} fallback={fallbackCurrency} />}
        <Button variant="secondary" onClick={() => setSheetOpen(true)} className="w-full">
          <Plus className="h-5 w-5" /> {t("people.addPerson")}
        </Button>
        {inactive.length > 0 && (
          <section className="mt-2">
            <h2 className="font-display text-lg font-bold">{t("people.inactiveTitle")}</h2>
            <p className="mb-2 text-sm text-muted">{t("people.inactiveDesc")}</p>
            <PeopleList people={inactive} expenses={expenses} fallback={fallbackCurrency} />
          </section>
        )}
      </main>

      <PersonFormSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  );
}

function PeopleList({
  people,
  expenses,
  fallback,
}: {
  people: Person[];
  expenses: Expense[];
  fallback: CurrencyCode;
}) {
  const { t, tc } = useLanguage();
  return (
    <div className={listSurface}>
      {people.map((p) => {
        const { owed, count, expenses: theirs } = personTotals(p.id, expenses);
        return (
          <Link href={`/people/detail?id=${p.id}`} key={p.id} className="flex min-h-[4.5rem] items-center gap-3 px-4 py-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
              style={{ backgroundColor: faceColor(p.color) }}
            >
              {initials(p.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate font-semibold">{p.name}</span>
                {p.linkedUserId && (
                  <Link2 className="h-4 w-4 shrink-0 text-paid" aria-label={t("people.linkedAccountAria")} />
                )}
              </span>
              <span className="block text-sm text-muted">{tc("people.expenseCount", count)}</span>
              <span className="block text-sm text-muted">{t("people.paid", { amount: currencyList(theirs.filter((e) => e.paid), fallback) })}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className={cn("block font-display text-lg font-bold", owed > 0 ? "text-due" : "text-muted")}>
                <Totals totals={totalsByCurrency(theirs.filter((e) => !e.paid))} fallback={fallback} />
              </span>
              <span className="block text-sm text-muted">{t("people.owes")}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
          </Link>
        );
      })}
    </div>
  );
}

function PersonFormSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [color, setColor] = useState(PERSON_COLORS[0]);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true);
    try {
      await addPerson(user.uid, { name: name.trim(), color, inviteEmail: inviteEmail.trim() || null });
      setName("");
      setInviteEmail("");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t("personForm.addTitle")} preventClose={saving}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label={t("personForm.name")} htmlFor="personName">
          <Input
            id="personName"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("personForm.namePlaceholder")}
          />
        </Field>
        <Field label={t("personForm.email")} htmlFor="inviteEmail">
          <Input
            id="inviteEmail"
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder={t("personForm.emailPlaceholder")}
          />
        </Field>
        <p className="-mt-2 text-xs text-muted">
          {t("personForm.emailHint")}
        </p>
        <Field label={t("personForm.color")} htmlFor="personColor">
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
        <Button type="submit" loading={saving} className="mt-2 w-full">
          {t("personForm.submit")}
        </Button>
      </form>
    </Sheet>
  );
}
