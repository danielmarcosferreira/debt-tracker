import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/lib/auth-context";
import { LanguageProvider } from "@/lib/language-context";
import { ThemeColor } from "@/components/ThemeColor";

const figtree = localFont({ src: "./fonts/figtree.woff2", variable: "--font-figtree", weight: "300 900" });
const bricolage = localFont({ src: "./fonts/bricolage.woff2", variable: "--font-bricolage", weight: "200 800" });

export const metadata: Metadata = {
  title: "DebtTracker",
  description: "Track credit card debt between you and the people you share cards with.",
};

export const viewport: Viewport = {
  // A custom `viewport` export replaces Next's automatic
  // `width=device-width, initial-scale=1` entirely, so it has to be repeated
  // here — omitting it left mobile browsers rendering at desktop width.
  width: "device-width",
  initialScale: 1,
  // Needed for env(safe-area-inset-*) to be non-zero on iPhones.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef3f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1826" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${figtree.variable} ${bricolage.variable} h-full antialiased`}
    >
      {/* overflow-x-hidden: app-wide guard so no element — native form
          controls on mobile in particular — can ever force the page to
          scroll/shift horizontally. */}
      <body className="flex min-h-full flex-col overflow-x-hidden bg-canvas font-sans text-ink">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <ThemeColor />
          <AuthProvider>
            <LanguageProvider>{children}</LanguageProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
