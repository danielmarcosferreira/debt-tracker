import type { Card, Category, CurrencyCode, Expense } from "./types";

/**
 * A purchase shared by several people is stored as one expense per person
 * ("share"), tied together by `split.groupId`. Each share has its own amount
 * and paid flag, so totals, "I owe", statements and the security rules keep
 * working on plain single-person expenses.
 */

/** Who a share is for; null is the owner. */
export interface SharePerson {
  personId: string | null;
  linkedUserId: string | null;
}

/** Same for every share of one charge (one purchase, or one installment of it). */
export function chargeKey(e: Expense): string {
  return e.split?.groupId ?? e.id;
}

/** Every share of the charge `e` belongs to, `e` included. */
export function sharesOf(e: Expense, all: Expense[]): Expense[] {
  const key = chargeKey(e);
  const shares = all.filter((other) => chargeKey(other) === key);
  return shares.length > 0 ? shares : [e];
}

/** The other installments of the same purchase, each as its list of shares, in order. */
export function otherCharges(e: Expense, all: Expense[]): Expense[][] {
  if (!e.installment) return [];
  const groups = new Map<string, Expense[]>();
  for (const other of all) {
    if (other.installment?.groupId !== e.installment.groupId || chargeKey(other) === chargeKey(e)) continue;
    groups.set(chargeKey(other), [...(groups.get(chargeKey(other)) ?? []), other]);
  }
  return Array.from(groups.values()).sort((a, b) => a[0].installment!.index - b[0].installment!.index);
}

export function sumAmounts(shares: Pick<Expense, "amount">[]): number {
  return shares.reduce((cents, s) => cents + Math.round(s.amount * 100), 0) / 100;
}

/** Splits to the cent; leftover cents go to the first people so the parts always add up. */
export function splitAmount(total: number, parts: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / parts);
  return Array.from({ length: parts }, (_, i) => (base + (i < cents - base * parts ? 1 : 0)) / 100);
}

export interface ChargeEdit {
  shares: Expense[];
  date: string;
  /** Left out for older expenses whose invoice isn't being changed. */
  invoiceMonth?: string;
}

export interface PurchaseFields {
  description: string;
  /** Full price of the charge, before splitting. */
  amount: number;
  cardId: Card["id"];
  cardName: string;
  currency: CurrencyCode;
  category: Category;
}

export interface ExpenseWrites {
  updates: { id: string; data: Partial<Omit<Expense, "id">> }[];
  creates: Omit<Expense, "id">[];
  deletes: Expense[];
}

/**
 * Works out the writes that make each charge match `fields` and be shared by
 * exactly `people`. Whoever already has a share keeps it, paid flag included;
 * people who are new take over a share nobody needs any more, or get a new
 * unpaid one; shares left without a person are deleted.
 */
export function planExpenseWrites(
  charges: ChargeEdit[],
  fields: PurchaseFields,
  people: SharePerson[],
  newGroupId: () => string
): ExpenseWrites {
  const writes: ExpenseWrites = { updates: [], creates: [], deletes: [] };
  const amounts = splitAmount(fields.amount, people.length);

  for (const { shares, date, invoiceMonth } of charges) {
    const kept = new Map(
      people.map((p) => [p.personId, shares.find((s) => s.personId === p.personId)] as const)
    );
    const spare = shares.filter((s) => !people.some((p) => kept.get(p.personId)?.id === s.id));
    const split =
      people.length > 1
        ? {
            groupId: shares.find((s) => s.split)?.split?.groupId ?? newGroupId(),
            count: people.length,
            total: fields.amount,
          }
        : null;

    people.forEach((person, i) => {
      const data = {
        ...fields,
        ...person,
        forSelf: person.personId === null,
        amount: amounts[i],
        date,
        ...(invoiceMonth ? { invoiceMonth } : {}),
        split,
      };
      const share = kept.get(person.personId) ?? spare.shift();
      if (share) {
        writes.updates.push({ id: share.id, data });
      } else {
        const rest: Partial<Expense> = { ...shares[0] };
        delete rest.id;
        writes.creates.push({ ...(rest as Omit<Expense, "id">), ...data, paid: false });
      }
    });
    writes.deletes.push(...spare);
  }
  return writes;
}
