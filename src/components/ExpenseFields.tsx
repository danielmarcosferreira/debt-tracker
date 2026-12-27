"use client";

import { useLanguage } from "@/lib/language-context";
import { categoryLabel } from "@/lib/i18n";
import { currencySymbol } from "@/lib/utils";
import { CATEGORIES } from "@/lib/types";
import type { Card, Category, CurrencyCode, Person } from "@/lib/types";
import { Chip } from "./ui/Chip";
import { Select } from "./ui/Input";
import { CardThumb } from "./CardFace";
import { faceColor } from "./cycle";

/** The big amount at the top of the expense forms. Typed digits fill in from the cents. */
export function AmountField({
  id,
  label,
  value,
  onChange,
  currency,
  autoFocus = false,
}: {
  autoFocus?: boolean;
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  currency: CurrencyCode;
}) {
  const { language } = useLanguage();
  const format = new Intl.NumberFormat(language === "pt" ? "pt-BR" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const display = value ? format.format(Number(value)) : "";

  return (
    <label htmlFor={id} className="flex flex-col items-center gap-1 rounded-2xl bg-sunken px-4 py-3 focus-within:ring-2 focus-within:ring-brand">
      <span className="text-sm font-semibold text-muted">{label}</span>
      <span className="flex max-w-full items-baseline justify-center gap-2 font-display font-bold">
        <span className="text-2xl text-muted">{currencySymbol(currency)}</span>
        <input
          id={id}
          data-autofocus={autoFocus || undefined}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={display}
          placeholder={format.format(0)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 11);
            onChange(Number(digits) ? (Number(digits) / 100).toString() : "");
          }}
          size={Math.max(4, (display || "0.00").length)}
          className="min-w-0 bg-transparent text-center text-4xl outline-none! placeholder:text-muted/50"
        />
      </span>
    </label>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      {children}
    </fieldset>
  );
}

const MAX_CHIPS = 6;

export function CardChoice({ cards, value, onChange }: { cards: Card[]; value: string; onChange: (id: string) => void }) {
  const { t } = useLanguage();
  return (
    <Group label={t("expenseForm.card")}>
      {cards.length > MAX_CHIPS ? (
        <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t("expenseForm.card")}>
          <option value="" disabled>
            {t("expenseForm.selectCard")}
          </option>
          {cards.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.currency})
            </option>
          ))}
        </Select>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {cards.map((c) => (
            <Chip key={c.id} selected={value === c.id} onClick={() => onChange(c.id)}>
              <CardThumb color={c.color} className="h-5 w-7 [&>span]:left-1 [&>span]:top-1.5 [&>span]:h-1.5 [&>span]:w-2" />
              <span className="min-w-0 truncate">{c.name}</span>
            </Chip>
          ))}
        </div>
      )}
    </Group>
  );
}

export function PersonChoice({
  people: everyone,
  value,
  onChange,
  keepId,
}: {
  people: Person[];
  value: string;
  onChange: (id: string) => void;
  /** Still offered even if they no longer use the cards, e.g. whoever an existing expense is for. */
  keepId?: string | null;
}) {
  const { t } = useLanguage();
  const people = everyone.filter((p) => !p.inactive || p.id === keepId);
  return (
    <Group label={t("expenseForm.whoFor")}>
      {people.length > MAX_CHIPS ? (
        <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t("expenseForm.whoFor")}>
          <option value="">{t("expenseForm.meOwn")}</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Chip selected={value === ""} onClick={() => onChange("")}>
            {t("form.me")}
          </Chip>
          {people.map((p) => (
            <Chip key={p.id} selected={value === p.id} onClick={() => onChange(p.id)}>
              <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ backgroundColor: faceColor(p.color) }} />
              {p.name}
            </Chip>
          ))}
        </div>
      )}
    </Group>
  );
}

export function CategoryChoice({ value, onChange }: { value: Category; onChange: (c: Category) => void }) {
  const { t, language } = useLanguage();
  return (
    <Group label={t("expenseForm.category")}>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <Chip key={c} selected={value === c} onClick={() => onChange(c)}>
            {categoryLabel(language, c)}
          </Chip>
        ))}
      </div>
    </Group>
  );
}
