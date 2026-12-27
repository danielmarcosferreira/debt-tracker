import { formatCurrency } from "@/lib/utils";
import type { CurrencyCode } from "@/lib/types";
import type { CurrencyTotals } from "@/lib/aggregates";

/** One line per currency: amounts in different currencies are never added or wrapped together. */
export function Totals({ totals, fallback = "USD" }: { totals: CurrencyTotals; fallback?: CurrencyCode }) {
  const entries = Object.entries(totals) as [CurrencyCode, number][];
  const list = entries.length ? entries : ([[fallback, 0]] as [CurrencyCode, number][]);
  return (
    <>
      {list.map(([code, amount]) => (
        <span key={code} className="block whitespace-nowrap">
          {formatCurrency(amount, code)}
        </span>
      ))}
    </>
  );
}
