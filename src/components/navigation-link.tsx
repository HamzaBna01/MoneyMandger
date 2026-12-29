"use client";

import { useEffect, useState, type ComponentProps } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useDict } from "./i18n-provider";

function canWarm() {
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  return !document.hidden && navigator.onLine && !connection?.saveData &&
    !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "");
}

function Pending() {
  const { pending } = useLinkStatus();
  const dict = useDict();
  useEffect(() => {
    if (!pending) return;
    document.documentElement.dataset.navigating = "true";
    return () => { delete document.documentElement.dataset.navigating; };
  }, [pending]);
  return pending ? <span role="status" className="absolute inset-0 rounded-[inherit] bg-primary/15 motion-safe:animate-pulse">
    <span className="sr-only">{dict.common.loading}</span>
  </span> : null;
}

export function NavigationLink({ href, children, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const pathname = usePathname();
  const [intent, setIntent] = useState(false);
  const [ready, setReady] = useState(false);

  // Upgrade just the two common dashboard destinations from skeleton to full
  // prefetch. Link only schedules visible links, so the hidden nav does no work.
  useEffect(() => {
    if (pathname !== "/" || (href !== "/transactions" && href !== "/accounts")) return;
    const timer = window.setTimeout(() => setReady(canWarm()), href === "/transactions" ? 900 : 1700);
    return () => window.clearTimeout(timer);
  }, [href, pathname]);

  function warm() {
    if (canWarm() && href !== location.pathname + location.search) {
      setIntent(true);
      if (href === "/transactions?new=1") void import("./transaction-dialog");
    }
  }
  return (
    <Link {...props} href={href} prefetch={intent || (ready && pathname === "/") ? true : null}
      onMouseEnter={warm} onMouseLeave={() => setIntent(false)} onFocus={warm}
      onBlur={() => setIntent(false)} onTouchStart={warm} onTouchEnd={() => setIntent(false)}>
      {children}
      <Pending />
    </Link>
  );
}
