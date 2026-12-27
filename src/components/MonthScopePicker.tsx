"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/lib/language-context";
import { cn, formatMonthYear } from "@/lib/utils";
import type { MonthScope } from "@/lib/hooks";

export function MonthSwitcher({
  monthKey,
  isCurrentMonth,
  onPrevMonth,
  onNextMonth,
  onToday,
  allLabel,
}: Pick<MonthScope, "monthKey" | "isCurrentMonth" | "onPrevMonth" | "onNextMonth" | "onToday"> & {
  allLabel?: string;
}) {
  const { t, language } = useLanguage();
  const arrow = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-brand disabled:opacity-0";

  return (
    <div className="flex min-w-0 flex-1 items-center rounded-2xl bg-surface p-1">
      <button type="button" onClick={onPrevMonth} disabled={!!allLabel} aria-label={t("expenses.prevMonth")} className={arrow}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      {/* When away from the current month, the whole label is the way back. */}
      <button
        type="button"
        onClick={onToday}
        disabled={!!allLabel || isCurrentMonth}
        className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center py-1 leading-tight"
      >
        <span className="max-w-full text-base font-bold" aria-live="polite">
          {allLabel ?? (monthKey ? formatMonthYear(monthKey, language) : " ")}
        </span>
        {!allLabel && !isCurrentMonth && (
          <span className="text-sm font-semibold text-brand underline underline-offset-2">{t("expenses.today")}</span>
        )}
      </button>
      <button type="button" onClick={onNextMonth} disabled={!!allLabel} aria-label={t("expenses.nextMonth")} className={arrow}>
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

/** One row: the month switcher, plus a toggle for "everything from this month on". */
export function MonthScopePicker({ children, ...props }: MonthScope & { children?: React.ReactNode }) {
  const { t } = useLanguage();
  const all = props.scope === "all";

  return (
    <div className="flex items-stretch gap-2">
      <MonthSwitcher {...props} allLabel={all ? t("scope.fromNow") : undefined} />
      <button
        type="button"
        onClick={() => props.setScope(all ? "month" : "all")}
        aria-pressed={all}
        className={cn(
          "min-w-12 rounded-2xl px-3 text-sm font-semibold",
          all ? "bg-brand text-on-brand" : "bg-surface text-muted"
        )}
      >
        {t("scope.all")}
      </button>
      {children}
    </div>
  );
}
