"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { useLanguage } from "@/lib/language-context";
import { formatMonthYear } from "@/lib/utils";
import { ExpenseFormSheet, type AddedExpense } from "./ExpenseFormSheet";

type Listener = (invoiceMonth: string) => void;

interface AddExpenseApi {
  openAddExpense: () => void;
  /** A screen can preselect a card for the form, and follow new expenses to their month. */
  register: (screen: { cardId?: string; onAdded?: Listener }) => () => void;
}

const Context = createContext<AddExpenseApi | null>(null);

export function useAddExpense() {
  return useContext(Context)!;
}

export function useAddExpenseScreen(cardId?: string, onAdded?: Listener) {
  const { register } = useAddExpense();
  useEffect(() => register({ cardId, onAdded }), [register, cardId, onAdded]);
}

export function AddExpenseProvider({ children }: { children: React.ReactNode }) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const screen = useRef<{ cardId?: string; onAdded?: Listener }>({});
  const [form, setForm] = useState<{ cardId?: string } | null>(null);
  const [toast, setToast] = useState<(AddedExpense & { id: number }) | null>(null);

  const register = useCallback((next: { cardId?: string; onAdded?: Listener }) => {
    screen.current = next;
    return () => {
      if (screen.current === next) screen.current = {};
    };
  }, []);
  const openAddExpense = useCallback(() => {
    setToast(null);
    setForm({ cardId: screen.current.cardId });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const view = () => {
    if (!toast) return;
    if (screen.current.onAdded) screen.current.onAdded(toast.invoiceMonth);
    else router.push(`/expenses?month=${toast.invoiceMonth}`);
    window.scrollTo({ top: 0 });
    setToast(null);
  };

  return (
    <Context.Provider value={{ openAddExpense, register }}>
      {children}
      <ExpenseFormSheet
        open={!!form}
        defaultCardId={form?.cardId}
        onClose={() => setForm(null)}
        onAdded={(added) => {
          screen.current.onAdded?.(added.invoiceMonth);
          setToast({ ...added, id: Date.now() });
        }}
      />
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+9.75rem)] z-40 flex justify-center px-4"
      >
        {toast && (
          <div key={toast.id} className="pointer-events-auto flex w-full max-w-md animate-rise items-center gap-3 rounded-2xl bg-ink py-2 pl-4 pr-2 text-canvas shadow-xl">
            <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-sm font-semibold">
              {t(toast.hasCycle ? "toast.added" : "toast.addedPlain", {
                month: formatMonthYear(toast.invoiceMonth, language),
              })}
            </p>
            <button type="button" onClick={view} className="min-h-11 rounded-xl px-3 text-sm font-bold underline underline-offset-4">
              {t("toast.view")}
            </button>
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
