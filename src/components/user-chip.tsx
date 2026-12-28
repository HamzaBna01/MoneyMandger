"use client";

import Link from "next/link";
import { LogOut, Settings, ChevronsUpDown, House } from "lucide-react";
import { ProfileAvatar } from "./profile-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDict } from "@/components/i18n-provider";
import { logoutAction } from "@/app/(dashboard)/actions";

export function UserChip({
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
  const { nav: t, settings } = useDict();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-xl border bg-card p-2 text-start backdrop-blur transition-colors hover:bg-accent">
        {photo ? (
          <House className="size-9 shrink-0 rounded-xl bg-primary/10 p-2 text-primary" />
        ) : (
          <ProfileAvatar name={name} className="size-9" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{photo ? householdName : name}</p>
          <p className="truncate text-xs text-muted-foreground">{photo ? settings.household : householdName}</p>
        </div>
        <ChevronsUpDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="w-56">
        <div className="px-1.5 py-1">
          <p className="text-sm font-medium">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem nativeButton={false} render={<Link href="/settings" />}>
          <Settings className="size-4" />
          {t.settings}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            void logoutAction();
          }}
        >
          <LogOut className="size-4" />
          {t.logout}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
