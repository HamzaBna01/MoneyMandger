import { cookies } from "next/headers";
import { MoneyToggle, MoneyVisibilityProvider } from "@/components/money-visibility";
import { connection } from "next/server";
import { requireHousehold } from "@/lib/session";
import { materializeDueRules } from "@/lib/recurring";
import { AppSidebar } from "@/components/app-sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Starfield } from "@/components/fx/starfield";

// Every dashboard route is per-user (reads the session cookie), so never cache.
export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Opt out of prerendering — this subtree depends on the incoming request
  // (session cookie) and must never be statically baked as a redirect.
  await connection();
  const { userId, userName, userEmail, household, householdId } = await requireHousehold();

  // Materialize recurring transactions automatically the next time the dashboard
  // is loaded so rules are processed without any manual action.
  await materializeDueRules(householdId);

  const cookieName = `barakah-hide-amounts-${userId}`;
  const initialHidden = (await cookies()).get(cookieName)?.value === "1";

  return (
    <MoneyVisibilityProvider cookieName={cookieName} initialHidden={initialHidden}>
      <div className="relative isolate flex h-screen overflow-hidden">
        <Starfield className="-z-10" />
        <AppSidebar
          name={userName}
          email={userEmail}
          householdName={household.name}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <header className="flex items-center justify-between border-b bg-background/60 px-4 py-3 backdrop-blur-xl md:hidden">
            <Logo />
            <div className="flex items-center gap-1">
              <MoneyToggle />
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </header>

          <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom,0px)+5rem)] pt-5 md:px-8 md:pb-8 md:pt-8">
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          </main>
        </div>

        <BottomNav
          userName={userName}
          userEmail={userEmail}
          householdName={household.name}
        />
      </div>
    </MoneyVisibilityProvider>
  );
}
