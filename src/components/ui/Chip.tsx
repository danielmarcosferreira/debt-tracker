import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition",
        selected ? "border-brand bg-brand-soft text-ink ring-1 ring-brand" : "border-line text-muted"
      )}
    >
      {children}
    </button>
  );
}
