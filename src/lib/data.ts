"use client";

import { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
  getDocs,
  arrayUnion,
  arrayRemove,
  deleteField,
} from "firebase/firestore";
import { db } from "./firebase";
import { addMonthsToKey, newId, shiftInstallmentDate } from "./utils";
import { splitAmount, type ExpenseWrites, type SharePerson } from "./split";
import type { Card, Person, Expense, CurrencyCode, Category } from "./types";

const cardsCol = collection(db, "cards");
const peopleCol = collection(db, "people");
const expensesCol = collection(db, "expenses");

// ---------- Cards ----------

export function useCards(uid: string | undefined) {
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    const q = query(cardsCol, where("ownerId", "==", uid));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Card);
      list.sort((a, b) => a.createdAt - b.createdAt);
      setCards(list);
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  return { cards: uid ? cards : [], loading: uid ? loading : false };
}

export async function addCard(
  ownerId: string,
  data: Omit<Card, "id" | "ownerId" | "createdAt">
) {
  await addDoc(cardsCol, { ...data, ownerId, createdAt: Date.now() });
}

export async function updateCard(id: string, data: Partial<Card>) {
  // `undefined` means the owner blanked an optional field; Firestore would
  // silently ignore it and keep the old value, so delete it explicitly.
  const patch = Object.fromEntries(
    Object.entries(data).map(([key, value]) => [key, value === undefined ? deleteField() : value])
  );
  await updateDoc(doc(db, "cards", id), patch);
}

export async function deleteCard(id: string) {
  await deleteDoc(doc(db, "cards", id));
}

/** Marks a card's invoice for one "yyyy-MM" cycle paid/unpaid to the card issuer — independent of each expense's own `paid` flag (which tracks reimbursement from the person it's for). */
export async function setCardInvoicePaid(cardId: string, monthKey: string, paid: boolean) {
  await updateDoc(doc(db, "cards", cardId), {
    paidInvoiceCycles: paid ? arrayUnion(monthKey) : arrayRemove(monthKey),
  });
}

// ---------- People ----------

export function usePeople(uid: string | undefined) {
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    const q = query(peopleCol, where("ownerId", "==", uid));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Person);
      list.sort((a, b) => a.name.localeCompare(b.name));
      setPeople(list);
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  return { people: uid ? people : [], loading: uid ? loading : false };
}

export async function addPerson(
  ownerId: string,
  data: { name: string; color: string; inviteEmail?: string | null }
) {
  await addDoc(peopleCol, {
    ownerId,
    name: data.name,
    color: data.color,
    inviteEmail: data.inviteEmail?.trim().toLowerCase() || null,
    linkedUserId: null,
    createdAt: Date.now(),
  });
}

export async function updatePerson(id: string, data: Partial<Person>) {
  await updateDoc(doc(db, "people", id), data);
}

export async function deletePerson(id: string) {
  await deleteDoc(doc(db, "people", id));
}

/**
 * A person can link their own account after being invited. When that happens
 * their past expenses (created before linking) won't have linkedUserId set
 * yet, since only the owner's client writes expenses. Call this once the
 * owner's session sees a person with linkedUserId set, to backfill.
 */
export async function reconcileLinkedExpenses(
  ownerId: string,
  personId: string,
  linkedUserId: string
) {
  const q = query(
    expensesCol,
    where("ownerId", "==", ownerId),
    where("personId", "==", personId)
  );
  const snap = await getDocs(q);
  const stale = snap.docs.filter((d) => d.data().linkedUserId !== linkedUserId);
  if (stale.length === 0) return;
  const batch = writeBatch(db);
  stale.forEach((d) => batch.update(d.ref, { linkedUserId }));
  await batch.commit();
}

// ---------- Expenses ----------

export function useExpenses(uid: string | undefined) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    const q = query(expensesCol, where("ownerId", "==", uid));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Expense);
      list.sort((a, b) => b.date.localeCompare(a.date));
      setExpenses(list);
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  return { expenses: uid ? expenses : [], loading: uid ? loading : false };
}

/** Cross-owner: expenses assigned to a person linked to this account, across any owner's ledger. */
export function useMyDebts(uid: string | undefined) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) return;
    const q = query(expensesCol, where("linkedUserId", "==", uid));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Expense);
      list.sort((a, b) => b.date.localeCompare(a.date));
      setExpenses(list);
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  return { expenses: uid ? expenses : [], loading: uid ? loading : false };
}

export interface NewExpenseInput {
  ownerId: string;
  cardId: string;
  cardName: string;
  ownerName: string;
  /** Who it is for; with more than one, each gets an equal part. */
  people: SharePerson[];
  description: string;
  amount: number;
  currency: CurrencyCode;
  category: Category;
  date: string;
  /** "yyyy-MM" invoice the (first) charge lands on; later installments follow one month apart. */
  invoiceMonth: string;
  /** When > 1, splits the amount into this many monthly installments instead of one expense. */
  installmentCount?: number;
  /**
   * Which installment number `date` represents (1-based, default 1). Use > 1 to log a purchase
   * that was already partway through its installment plan before you started tracking it here —
   * only installments from this number onward are created. `amount` is always the purchase's
   * total price; each installment is `amount / installmentCount` regardless of where it starts.
   */
  installmentStart?: number;
}

export async function addExpense(input: NewExpenseInput) {
  const count = Math.max(1, Math.floor(input.installmentCount ?? 1));
  const start = Math.min(count, Math.max(1, Math.floor(input.installmentStart ?? 1)));
  const base = {
    ownerId: input.ownerId,
    cardId: input.cardId,
    cardName: input.cardName,
    ownerName: input.ownerName,
    description: input.description,
    currency: input.currency,
    category: input.category,
    paid: false,
    createdAt: Date.now(),
  };
  const planId = newId();
  const chargeAmount = Math.round((input.amount / count) * 100) / 100;
  const parts = splitAmount(chargeAmount, input.people.length);
  const batch = writeBatch(db);
  const day = Number(input.date.slice(8, 10));

  for (let i = start; i <= count; i++) {
    const split =
      input.people.length > 1 ? { groupId: newId(), count: input.people.length, total: chargeAmount } : null;
    input.people.forEach((person, n) => {
      batch.set(doc(expensesCol), {
        ...base,
        ...person,
        forSelf: person.personId === null,
        amount: parts[n],
        date: count > 1 ? shiftInstallmentDate(input.date, i - start, day) : input.date,
        invoiceMonth: addMonthsToKey(input.invoiceMonth, i - start),
        installment: count > 1 ? { groupId: planId, index: i, count } : null,
        split,
      });
    });
  }
  await batch.commit();
}

export async function markExpensePaid(id: string, paid: boolean) {
  await updateDoc(doc(db, "expenses", id), { paid });
}

export async function deleteExpense(id: string) {
  await deleteDoc(doc(db, "expenses", id));
}

/** Deletes several expenses atomically — used to remove "this and future" installments together. */
export async function deleteExpenses(ids: string[]) {
  if (ids.length === 0) return;
  if (ids.length === 1) {
    await deleteExpense(ids[0]);
    return;
  }
  const batch = writeBatch(db);
  ids.forEach((id) => batch.delete(doc(db, "expenses", id)));
  await batch.commit();
}

/** Puts each expense on the given invoice — used to re-file older expenses once a card's closing date is known. */
export async function setInvoiceMonths(moves: { id: string; invoiceMonth: string }[]) {
  // Firestore caps a batch at 500 writes.
  for (let i = 0; i < moves.length; i += 450) {
    const batch = writeBatch(db);
    moves
      .slice(i, i + 450)
      .forEach(({ id, invoiceMonth }) => batch.update(doc(db, "expenses", id), { invoiceMonth }));
    await batch.commit();
  }
}

export async function updateExpense(id: string, data: Partial<Omit<Expense, "id">>) {
  await updateDoc(doc(db, "expenses", id), data);
}

/**
 * Commits an edit planned by `planExpenseWrites`, plus the new dates of any
 * other installments that move along with it, all in one batch.
 */
export async function saveExpenseWrites(
  writes: ExpenseWrites,
  dateShifts: { id: string; date: string; invoiceMonth: string }[] = []
) {
  const batch = writeBatch(db);
  writes.updates.forEach(({ id, data }) => batch.update(doc(db, "expenses", id), data));
  writes.creates.forEach((data) => batch.set(doc(expensesCol), data));
  writes.deletes.forEach(({ id }) => batch.delete(doc(db, "expenses", id)));
  dateShifts.forEach(({ id, ...shifted }) => batch.update(doc(db, "expenses", id), shifted));
  await batch.commit();
}
