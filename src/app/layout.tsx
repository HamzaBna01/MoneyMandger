import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import "./appearance.css";
import { cookies } from "next/headers";
import { AppearanceProvider } from "@/components/appearance";
import { appearanceCookie, parseAppearance } from "@/lib/appearance";
import { ThemeProvider } from "@/components/theme-provider";
import { LoginTransition } from "@/components/fx/login-transition";
import { I18nProvider } from "@/components/i18n-provider";
import { Toaster } from "@/components/ui/sonner";
import { getLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { localeDir } from "@/lib/i18n/config";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const display = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  icons: { apple: "/barakah-192.png" },
  title: "Barakah — Household Money Manager",
  description: "Shared budgeting and money tracking for your household.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const dir = localeDir[locale];
  const appearance = parseAppearance((await cookies()).get(appearanceCookie)?.value);

  return (
    <html
      data-palette={appearance.palette}
      data-oled={appearance.oled}
      data-reduced={appearance.reduced}
      data-finish={appearance.finish}
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={`${inter.variable} ${display.variable}`}
    >
      <body className="min-h-screen bg-background font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <I18nProvider dict={dict} locale={locale}>
            <AppearanceProvider initial={appearance}>
              <LoginTransition />
              {children}
              <Toaster richColors position="top-center" />
            </AppearanceProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
