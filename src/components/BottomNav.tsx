"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, CreditCard, Users, Receipt, HandCoins, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/language-context";
import { useAddExpense } from "./AddExpense";
import type { TranslationKey } from "@/lib/i18n";

type Item = { href: string; labelKey: TranslationKey; icon: typeof House };

const items: Item[] = [
  { href: "/dashboard", labelKey: "nav.home", icon: House },
  { href: "/cards", labelKey: "nav.cards", icon: CreditCard },
  { href: "/expenses", labelKey: "nav.expenses", icon: Receipt },
  { href: "/people", labelKey: "nav.people", icon: Users },
  { href: "/i-owe", labelKey: "nav.iOwe", icon: HandCoins },
];

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const { openAddExpense } = useAddExpense();

  const link = ({ href, labelKey, icon: Icon }: Item) => {
    const active = pathname === href || pathname.startsWith(href + "/");
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
          active ? "text-brand" : "text-muted"
        )}
      >
        <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", active && "bg-brand-soft")}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {t(labelKey)}
      </Link>
    );
  };

  return (
    <>
      {/* Aligned to the content column, clear of the tabs, within reach of the thumb. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-40 mx-auto flex max-w-lg justify-end px-4">
        <button
          type="button"
          onClick={openAddExpense}
          aria-label={t("expenses.addExpense")}
          className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand text-on-brand shadow-lg ring-4 ring-canvas active:scale-95"
        >
          <Plus className="h-8 w-8" strokeWidth={2.5} aria-hidden="true" />
        </button>
      </div>
      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface px-1 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto flex max-w-lg items-center pb-1 pt-1">{items.map(link)}</div>
      </nav>
    </>
  );
}
