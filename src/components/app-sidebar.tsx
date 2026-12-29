"use client";

import { NavigationLink } from "./navigation-link";
import { usePathname } from "next/navigation";
import { AppearancePicker } from "@/components/appearance";
import { NavProfile } from "@/components/nav-profile";
import { MoneyToggle } from "./money-visibility";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";
import { UserChip } from "@/components/user-chip";
import { useDict } from "@/components/i18n-provider";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function AppSidebar({
  name,
  email,
  photo,
  householdName,
}: {
  name: string;
  email: string;
  photo: string | null;
  householdName: string;
}) {
  const pathname = usePathname();
  const dict = useDict();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-e bg-sidebar backdrop-blur-2xl md:flex">
      <div className="flex items-center justify-between gap-1 px-2.5 py-4">
        <NavProfile name={name} photo={photo} />
        <div className="flex shrink-0 items-center gap-0.5 md:gap-0 md:[&>button]:size-7.5">
          <MoneyToggle />
          <AppearancePicker />
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <NavigationLink
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-300",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {active && (
                <span className="nav-active-bar absolute inset-y-2 start-0 w-1 rounded-full bg-primary" />
              )}
              <item.icon className="size-4.5 transition-transform duration-300 group-hover:scale-110" />
              {dict.nav[item.labelKey]}
            </NavigationLink>
          );
        })}
      </nav>

      <div className="p-3">
        <UserChip photo={photo} name={name} email={email} householdName={householdName} />
      </div>
    </aside>
  );
}
