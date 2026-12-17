"use client";

import { useDict } from "@/components/i18n-provider";

export default function DashboardLoading() {
  const dict = useDict();
  return (
    <div role="status" className="space-y-5 motion-safe:animate-pulse">
      <span className="sr-only">{dict.common.loading}</span>
      <div className="h-8 w-40 rounded-lg bg-muted" />
      <div className="h-24 rounded-2xl bg-muted" />
      <div className="h-44 rounded-2xl border bg-card" />
    </div>
  );
}
