"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

/** Keeps the browser/status-bar colour in step with the in-app theme toggle, not just the OS setting. */
export function ThemeColor() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const color = resolvedTheme === "dark" ? "#0a1826" : "#eef3f5";
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", color));
  }, [resolvedTheme]);
  return null;
}
