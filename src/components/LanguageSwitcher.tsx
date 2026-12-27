"use client";

import { useLanguage } from "@/lib/language-context";
import { LANGUAGES } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Compact EN/PT toggle for pre-auth pages, where the full Profile settings aren't reachable yet. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-2xl bg-sunken p-1",
        className
      )}
    >
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLanguage(l.code)}
          aria-label={l.label}
          aria-pressed={language === l.code}
          className={cn(
            "h-11 w-11 rounded-xl text-sm font-semibold uppercase transition",
            language === l.code
              ? "bg-surface text-ink shadow-sm"
              : "text-muted"
          )}
        >
          {l.code}
        </button>
      ))}
    </div>
  );
}
