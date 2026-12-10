import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { Providers } from "@/components/providers";
import { LocaleProvider } from "@/lib/i18n/client";
import { getT } from "@/lib/i18n/server";

import "./globals.css";

/*
 * Fonts are self-hosted (variable woff2, latin subset, SIL Open Font License, via Fontsource) rather than
 * fetched from Google at build time: builds then need no network, and Google's switch to extension-less
 * font URLs for Jost broke next/font/google's loader ("Cannot read properties of null (reading '1')").
 */
const bodoni = localFont({
  src: [
    { path: "./fonts/bodoni-moda-latin-wght-normal.woff2", weight: "400 900", style: "normal" },
    { path: "./fonts/bodoni-moda-latin-wght-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-bodoni",
  display: "swap",
  // Named fallbacks live in globals.css (--font-display); next/font emits these unquoted, so keep them single-word.
  fallback: ["Georgia", "serif"],
});

const jost = localFont({
  src: [{ path: "./fonts/jost-latin-wght-normal.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-jost",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: { default: t.home.metaTitle, template: "%s | New Look Spa" },
    description: t.home.metaDescription,
  };
}

export const viewport: Viewport = { themeColor: "#0E0D0F", colorScheme: "dark" };

/** The locale is resolved per request (cookie `nl_locale`, else Accept-Language) and drives `<html lang>`. */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { t, locale } = await getT();
  return (
    <html lang={locale} className={`${bodoni.variable} ${jost.variable}`}>
      <body className="bg-obsidian text-pearl">
        <LocaleProvider initialLocale={locale}>
        <Providers>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:bg-magenta focus:px-4 focus:py-2"
          >
            {t.common.skipToContent}
          </a>
          {children}
        </Providers>
        </LocaleProvider>
      </body>
    </html>
  );
}
