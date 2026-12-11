import type { Metadata } from "next";
import { Instrument_Sans, Fraunces } from "next/font/google";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";
import { THEME_PREPAINT_SCRIPT } from "@/lib/theme";

// Instrument Sans: a crisp, slightly condensed grotesque — distinctive letterforms, but built for
// reading at 13–15px, and it has true tabular figures (salaries/counts align in columns).
const uiSans = Instrument_Sans({
  variable: "--font-ui-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Aora",
  description: "Opportunity intelligence for Product Designers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the pre-paint script may set data-theme on <html> before React hydrates.
    <html lang="en" className={`${uiSans.variable} ${fraunces.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Applies a stored Light/Dark choice before the first paint (no flash). System needs no script. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_PREPAINT_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
