import { AppearancePicker } from "@/components/appearance";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center px-3 pt-16 pb-6 text-foreground sm:px-6">
      <div className="absolute end-4 top-4 z-10 flex items-center gap-1">
        <AppearancePicker />
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
      {children}
    </div>
  );
}
