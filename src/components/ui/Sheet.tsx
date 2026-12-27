"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { useLanguage } from "@/lib/language-context";

export function Sheet({
  open,
  onClose,
  title,
  children,
  preventClose = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Blocks backdrop click, Escape, and the X button — e.g. while a save/delete request is in flight. */
  preventClose?: boolean;
}) {
  const { t } = useLanguage();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const target = panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? panel.current;
    target?.focus({ preventScroll: true });
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !preventClose) onClose();
      if (e.key !== "Tab" || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>(
        "button:not(:disabled), [href], input:not(:disabled), select, textarea"
      );
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel.current)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, preventClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        className="absolute inset-0 bg-[#06121d]/55"
        onClick={preventClose ? undefined : onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative z-10 flex max-h-[90dvh] w-full max-w-lg animate-rise flex-col rounded-t-3xl bg-surface shadow-2xl outline-none"
      >
        <div className="px-5 pt-2">
          <div className="mx-auto h-1 w-10 rounded-full bg-line" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3 py-2">
            <h2 id={titleId} className="font-display text-xl font-bold">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={preventClose}
              className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted disabled:opacity-30"
              aria-label={t("common.close")}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        {/* overflow-x-hidden: native date controls can be wider than CSS allows. */}
        <div className="overflow-y-auto overflow-x-hidden overscroll-contain px-5 pt-1">
          {children}
          <div className="h-[calc(env(safe-area-inset-bottom)+1.25rem)]" />
        </div>
      </div>
    </div>
  );
}

/** Keeps a form's main button in view while the sheet content scrolls. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-2 border-t border-line bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-3">
      {children}
    </div>
  );
}
