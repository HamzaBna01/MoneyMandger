"use client";

import Link from "next/link";
import { useDict } from "./i18n-provider";
import { Logo } from "./logo";
import { ProfileAvatar } from "./profile-avatar";

export function NavProfile({ name, photo }: { name: string; photo: string | null }) {
  const { settings } = useDict();
  if (!photo) return <Logo />;

  const firstName = name.trim().split(/\s+/)[0];
  return (
    <Link href="/settings" title={name} aria-label={settings.yourProfile + " · " + name}
      className="group -my-1.5 flex min-h-11 min-w-0 items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
      <ProfileAvatar name={name} photo={photo}
        className="size-9 ring-2 ring-primary/40 ring-offset-2 ring-offset-background transition-shadow group-hover:ring-primary md:size-8 md:ring-offset-sidebar" />
      <bdi className="truncate font-display text-lg font-bold tracking-tight group-hover:text-primary md:text-base">
        {firstName}
      </bdi>
    </Link>
  );
}
