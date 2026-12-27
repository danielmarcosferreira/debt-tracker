import { cn } from "@/lib/utils";

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex gap-1 rounded-2xl bg-sunken p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            "min-h-11 flex-1 rounded-xl px-3 text-sm font-semibold transition",
            value === o.value ? "bg-surface text-ink shadow-sm" : "text-muted"
          )}
        >
          <span className="inline-block first-letter:uppercase">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
