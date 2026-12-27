"use client";

import Link from "next/link";
import { CardFace } from "./CardFace";
import { useLanguage } from "@/lib/language-context";
import { cardBalance } from "@/lib/aggregates";
import { cn, formatCurrency } from "@/lib/utils";
import type { Card, Expense } from "@/lib/types";

/** A card and its limit in one frame, so it's plain the limit belongs to that card. */
export function CardWithLimit({ card, expenses, href }: { card: Card; expenses: Expense[]; href?: string }) {
  const frame = "block rounded-[1.75rem] border border-line bg-surface p-2";
  const content = (
    <>
      <CardFace card={card} expenses={expenses} />
      <CardLimit card={card} expenses={expenses} />
    </>
  );
  return href ? (
    <Link href={href} className={cn(frame, "active:opacity-90")}>
      {content}
    </Link>
  ) : (
    <div className={frame}>{content}</div>
  );
}

/** How much of the limit is still free, or a note that the card has none. */
function CardLimit({ card, expenses }: { card: Card; expenses: Expense[] }) {
  const { t } = useLanguage();
  if (!card.limit) {
    return (
      <div className="px-3 pb-3 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="font-semibold">{t("limit.available")}</p>
          <p className="font-display text-xl font-bold text-muted">{t("limit.none")}</p>
        </div>
        <p className="mt-1 text-sm text-muted">{t("limit.noneDesc")}</p>
      </div>
    );
  }

  const used = cardBalance(card.id, expenses);
  const left = card.limit - used;
  const leftPct = Math.min(100, Math.max(0, (left / card.limit) * 100));
  const level = leftPct <= 10 ? "low" : leftPct <= 30 ? "warn" : "ok";
  const money = (amount: number) => formatCurrency(amount, card.currency);

  return (
    <div className="px-3 pb-3 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold">{t("limit.available")}</p>
        <p
          className={cn(
            "font-display text-2xl font-bold",
            level === "low" ? "text-overdue" : level === "warn" ? "text-due" : "text-paid"
          )}
        >
          {money(Math.max(0, left))}
        </p>
      </div>
      {/* The filled part is what's left, so the bar empties as the card is used. */}
      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
        <div
          className={cn("h-full rounded-full", level === "low" ? "bg-overdue" : level === "warn" ? "bg-due" : "bg-paid")}
          style={{ width: `${leftPct}%` }}
        />
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm text-muted">
        <p>{t("limit.used", { amount: money(used) })}</p>
        <p>{t("limit.total", { amount: money(card.limit) })}</p>
      </div>
      {left < 0 && <p className="mt-1 text-sm font-semibold text-overdue">{t("limit.over", { amount: money(-left) })}</p>}
    </div>
  );
}
