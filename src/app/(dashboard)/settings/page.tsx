import { photoSource } from "@/lib/profile-photo";
import { googleEnabled } from "@/lib/auth-users";
import { format } from "date-fns";
import { requireHousehold } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { centsToInput } from "@/lib/money";
import { SettingsClient, type MemberView } from "@/components/settings-client";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ google?: string; tab?: string }> }) {
  const { google, tab } = await searchParams;
  const { householdId, household, userId, role } = await requireHousehold();

  const [memberships, invites] = await Promise.all([
    prisma.membership.findMany({
      where: { householdId },
      include: { user: { select: { name: true, email: true, googleSub: true, photo: { select: { data: true } } } } },
      orderBy: { role: "asc" },
    }),
    prisma.invite.findMany({
      where: { householdId },
      select: { id: true, email: true, role: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const self = memberships.find((m) => m.userId === userId);

  const members: MemberView[] = memberships.map((m) => ({
    membershipId: m.id,
    photo: photoSource(m.user.photo),
    name: m.user.name,
    email: m.user.email,
    role: m.role as "OWNER" | "MEMBER" | "VIEWER",
    isSelf: m.userId === userId,
  }));

  return (
    <SettingsClient
      showHousehold={tab === "household"}
      household={{ name: household.name, baseCurrency: household.baseCurrency }}
      savingsGoal={{
        start: household.savingsGoalStart?.toISOString().slice(0, 10) ??
          (household.savingsMonthlyCents ? "" : format(new Date(), "yyyy-MM-dd")),
        amount: household.savingsMonthlyCents != null ? centsToInput(household.savingsMonthlyCents) : "",
        deadline: household.savingsGoalDeadline
          ? format(household.savingsGoalDeadline, "yyyy-MM-dd")
          : "",
      }}
      profile={{
        photo: photoSource(self?.user.photo), role,
        name: self?.user.name ?? "", email: self?.user.email ?? "",
        googleEnabled, connected: Boolean(self?.user.googleSub), linkError: google === "error",
      }}
      isOwner={role === "OWNER"}
      members={members}
      invites={invites.map((i) => ({ id: i.id, email: i.email, role: i.role }))}
    />
  );
}
