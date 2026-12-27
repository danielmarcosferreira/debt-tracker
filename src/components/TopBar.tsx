"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { ThemeToggle } from "./ThemeToggle";
import { initials } from "@/lib/utils";
import type { ReactNode } from "react";

export function TopBar({ title, subtitle }: { title: string; subtitle?: string }) {
  const { user, profile } = useAuth();
  const { t } = useLanguage();
  const name = profile?.name || user?.displayName || user?.email || "?";

  return (
    <header className="flex items-center justify-between gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.875rem)]">
      <div className="min-w-0">
        <h1 className="truncate font-display text-[1.75rem] font-bold leading-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle />
        <Link
          href="/profile"
          aria-label={t("common.profile")}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-sm font-bold text-on-brand"
        >
          {initials(name)}
        </Link>
      </div>
    </header>
  );
}

/** Header for second-level pages: where you came from on the left, page actions on the right. */
export function BackBar({ href, label, children }: { href: string; label: string; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-canvas/95 px-2 pb-1 pt-[calc(env(safe-area-inset-top)+0.5rem)] backdrop-blur">
      <Link href={href} className="flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-base font-semibold text-brand">
        <ArrowLeft className="h-5 w-5" aria-hidden="true" /> {label}
      </Link>
      <div className="flex gap-1">{children}</div>
    </header>
  );
}

export const iconButton =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted disabled:opacity-40";
