"use client";

import { cn, currencySymbol } from "@/lib/utils";
import { useLanguage } from "@/lib/language-context";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import type {
  InputHTMLAttributes,
  LabelHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";
import type { CurrencyCode } from "@/lib/types";

export function Field({
  label,
  children,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    // min-w-0: as a grid/flex item this otherwise defaults to min-width:auto,
    // which stops it (and native controls inside it, e.g. type="date") from
    // ever shrinking below their content's intrinsic width — on a 2-column
    // row that's what was forcing the whole sheet wider than the screen.
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}

// text-base (16px), not smaller: iOS Safari auto-zooms the whole page on
// focus for any input under 16px, which is the "width" glitch on mobile.
const fieldClasses =
  "block h-12 w-full min-w-0 max-w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink placeholder:text-muted/70 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30 disabled:opacity-50";

const DATE_LIKE_TYPES = new Set(["date", "time", "datetime-local", "month", "week"]);

export function Input({ className, type, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={cn(
        fieldClasses,
        // iOS Safari's date/time inputs ignore `width: 100%` outright and lay
        // out at their own intrinsic size in any container. Starting from a
        // near-zero basis and letting min-width pull it back up to the
        // container is the documented workaround — `!important` because it
        // has to win over fieldClasses' own `w-full`.
        type && DATE_LIKE_TYPES.has(type) && "!w-px !min-w-full",
        className
      )}
      {...props}
    />
  );
}

/**
 * Money input that masks its value like a cash-register: typed digits fill
 * in from the right (cents first), and the whole/decimal parts are grouped
 * and separated the way the active language formats numbers. Reports back a
 * plain decimal string (e.g. "1234.50") so callers can keep treating the
 * value as a normal numeric string.
 */
export function CurrencyInput({
  id,
  value,
  onChange,
  currency,
  required,
  placeholder,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  currency: CurrencyCode;
  required?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const { language } = useLanguage();
  const locale = language === "pt" ? "pt-BR" : "en-US";
  const symbol = currencySymbol(currency);

  const cents = value ? Math.round(Number(value) * 100) : 0;
  const display =
    value && !Number.isNaN(cents)
      ? new Intl.NumberFormat(locale, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(cents / 100)
      : "";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    onChange(digits ? (Number(digits) / 100).toString() : "");
  };

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
        {symbol}
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        required={required}
        value={display}
        onChange={handleChange}
        placeholder={placeholder ?? "0.00"}
        className={cn(fieldClasses, "pl-11", className)}
      />
    </div>
  );
}

export function PasswordInput({
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  const { t } = useLanguage();

  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        className={cn(fieldClasses, "pr-12", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t("common.hidePassword") : t("common.showPassword")}
        className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldClasses, className)} {...props}>
      {children}
    </select>
  );
}

export function Label(props: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className="text-sm font-semibold text-ink"
      {...props}
    />
  );
}
