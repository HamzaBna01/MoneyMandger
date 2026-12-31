"use client";

import { AppearanceSettings } from "./appearance";
import { MoneyInput } from "@/components/money-visibility";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { InstallApp } from "@/components/install-app";
import { Loader2, UserPlus, Trash2, Eye, EyeOff, Coins, House, Users, LockKeyhole, UserRound, Palette, ChevronRight, Mail } from "lucide-react";
import { toast } from "sonner";
import { GoogleButton } from "./google-button";
import { connectGoogleAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileAvatar } from "./profile-avatar";
import { PhotoPicker, type PhotoEdit } from "./photo-picker";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  updateHousehold,
  updateSavingsGoal,
  updateProfile,
  changePassword,
  inviteMember,
  updateMemberRole,
  removeMember,
  cancelInvite,
  type ActionState,
} from "@/app/(dashboard)/settings/actions";
import { useDict } from "@/components/i18n-provider";
import { fmt } from "@/lib/i18n/interpolate";

const ROLE_VALUES = ["OWNER", "MEMBER", "VIEWER"] as const;

export interface MemberView {
  membershipId: string;
  photo: string | null;
  name: string;
  email: string;
  role: "OWNER" | "MEMBER" | "VIEWER";
  isSelf: boolean;
}
export interface InviteView {
  id: string;
  email: string;
  role: string;
}

function SaveButton({ label }: { label?: string }) {
  const { pending } = useFormStatus();
  const fallback = useDict().common.saveChanges;
  return (
    <Button className="h-11 w-full rounded-full px-6 font-semibold sm:w-auto" type="submit" disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}
      {label ?? fallback}
    </Button>
  );
}

export function SettingsClient({
  showHousehold,
  household,
  savingsGoal,
  profile,
  isOwner,
  members,
  invites,
}: {
  showHousehold: boolean;
  household: { name: string; baseCurrency: string };
  savingsGoal: { amount: string; start: string; deadline: string };
  profile: ProfileView;
  isOwner: boolean;
  members: MemberView[];
  invites: InviteView[];
}) {
  const t = useDict().settings;
  const [tab, setTab] = useState(showHousehold ? 1 : 0);
  const appearance = useDict().appearance;
  return (
    <div className="mx-auto max-w-5xl space-y-3 pb-4 sm:space-y-6 [&_[data-slot=card]]:min-w-0 [&_[data-slot=card]]:rounded-3xl [&_[data-slot=card]]:bg-popover/95 [&_[data-slot=card]]:shadow-sm sm:[&_[data-slot=card]]:[--card-spacing:1.5rem] [&_[data-slot=card-title]]:font-semibold [&_input]:min-w-0 [&_input]:rounded-xl [&_input]:bg-background/65 [&_input:not([type=hidden])]:h-11">
      <header className="flex flex-col justify-between gap-2 sm:gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-[1.75rem] font-bold tracking-tight sm:text-3xl">{t.title}</h1>
          <p className="hidden text-sm text-muted-foreground sm:block">{t.subtitle}</p>
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-3xl border bg-muted/80 p-1">
          {[t.yourProfile, t.household, appearance.title].map((label, index) => {
            const Icon = [UserRound, House, Palette][index];
            const active = tab === index;
            return (
              <button key={label} type="button" aria-pressed={active} onClick={() => setTab(index)}
                className={cn("flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1 text-xs sm:flex-row sm:gap-2 sm:px-4 sm:text-sm font-semibold transition-colors",
                  active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                <Icon className="size-4 shrink-0" />{label}
              </button>
            );
          })}
        </div>
      </header>

      {tab === 2 && <AppearanceSettings />}
      <div hidden={tab !== 0}>
        <div className="grid items-start gap-3 lg:grid-cols-2 lg:gap-6">
          <ProfileCard profile={profile} />
          <div className="min-w-0 space-y-3">
            <ChangePasswordCard email={profile.email} />
            <InstallApp />
          </div>
        </div>
      </div>
      <div hidden={tab !== 1}>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-5">
            <HouseholdCard household={household} disabled={!isOwner} />
            <div id="savings-goal"><SavingsGoalCard goal={savingsGoal} disabled={!isOwner} /></div>
          </div>
          <MembersCard isOwner={isOwner} members={members} invites={invites} />
        </div>
      </div>
    </div>
  );
}

function HouseholdCard({
  household,
  disabled,
}: {
  household: { name: string; baseCurrency: string };
  disabled: boolean;
}) {
  const [state, action] = useActionState<ActionState, FormData>(updateHousehold, {});
  const t = useDict().settings;

  useEffect(() => {
    if (state.message) toast.success(state.message);
    else if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><House className="size-5 text-primary" />{t.household}</CardTitle>
      </CardHeader>
      <CardContent>
        <form key={JSON.stringify(household)} action={action} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="hh-name">{t.name}</Label>
            <Input
              id="hh-name"
              name="name"
              defaultValue={household.name}
              disabled={disabled}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hh-cur">{t.baseCurrency}</Label>
            <Input
              id="hh-cur"
              name="baseCurrency"
              defaultValue={household.baseCurrency}
              disabled={disabled}
              maxLength={8}
              required
            />
            <p className="text-xs text-muted-foreground">{t.baseCurrencyHint}</p>
          </div>
          {disabled ? (
            <p className="text-xs text-muted-foreground">{t.ownerOnly}</p>
          ) : (
            <SaveButton />
          )}
        </form>
      </CardContent>
    </Card>
  );
}

function SavingsGoalCard({
  goal,
  disabled,
}: {
  goal: { amount: string; start: string; deadline: string };
  disabled: boolean;
}) {
  const [state, action] = useActionState<ActionState, FormData>(
    updateSavingsGoal,
    {}
  );
  const t = useDict().settings.savingsGoal;
  const [start, setStart] = useState(goal.start);
  const [hasAmount, setHasAmount] = useState(Boolean(goal.amount));

  useEffect(() => {
    if (state.message) toast.success(state.message);
    else if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Coins className="size-5 text-primary" />
          {t.title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form key={JSON.stringify(goal)} action={action} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="sg-amount">{t.target}</Label>
              <MoneyInput
                id="sg-amount"
                onChange={e => setHasAmount(Boolean(e.target.value.trim()))}
                name="amount"
                defaultValue={goal.amount}
                placeholder={t.targetPlaceholder}
                disabled={disabled}
              />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="sg-start">{t.startDate}</Label>
              <Input id="sg-start" name="start" type="date" value={start}
                onChange={e => setStart(e.target.value)} disabled={disabled} />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="sg-deadline">{t.targetDate}</Label>
              <Input
                id="sg-deadline"
                name="deadline"
                min={hasAmount && start ? start : undefined}
                type="date"
                defaultValue={goal.deadline}
                disabled={disabled}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t.hint}</p>
          {disabled ? (
            <p className="text-xs text-muted-foreground">{t.ownerOnly}</p>
          ) : (
            <SaveButton label={t.save} />
          )}
        </form>
      </CardContent>
    </Card>
  );
}

type ProfileView = {
  photo: string | null;
  role: MemberView["role"];
  name: string;
  email: string;
  googleEnabled: boolean;
  connected: boolean;
  linkError: boolean;
};

function ProfileCard({ profile }: { profile: ProfileView }) {
  const { auth, common } = useDict();
  const t = useDict().settings;
  const [name, setName] = useState(profile.name);
  const [edit, setEdit] = useState<PhotoEdit>();
  const [state, action, pending] = useActionState(async (prev: ActionState, form: FormData) => {
    if (edit) form.set("photo", edit.file);
    if (edit === null) form.set("removePhoto", "1");
    const result = await updateProfile(prev, form);
    if (result.ok) {
      setEdit(undefined);
      setName(name.trim());
      toast.success(result.message);
    }
    return result;
  }, {});
  const photo = edit === undefined ? profile.photo : edit?.preview ?? null;

  return (
    <Card className="gap-0 pt-0">
      <div className="relative isolate overflow-hidden bg-linear-to-br from-[var(--hero-start)] to-[var(--hero-end)] px-4 pt-3 pb-12 text-white sm:px-5 sm:pt-5 sm:pb-16">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[repeating-radial-gradient(ellipse_at_85%_160%,transparent_0_12px,var(--etch)_13px,transparent_14px_20px),radial-gradient(ellipse_at_85%_95%,var(--hero-haze),transparent_70%)] rtl:-scale-x-100" />
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">{t.yourProfile}</h2>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[color:var(--pale)] ring-1 ring-white/20">{t.roles[profile.role]}</span>
        </div>
      </div>
      <CardContent className="relative -mt-12">
        <form action={action}>
          <fieldset disabled={pending} className="min-w-0 space-y-3 sm:space-y-5">
            <PhotoPicker name={name} photo={photo} onChange={setEdit} />
            <div className="space-y-2">
              <Label htmlFor="p-name">{t.name}</Label>
              <Input id="p-name" name="name" value={name} onChange={e => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-email">{t.email}</Label>
              <div className="relative">
                <Mail className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="ps-10 text-muted-foreground" id="p-email" value={profile.email} readOnly />
              </div>
            </div>
            {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
            <Button type="submit" className="h-11 w-full rounded-full font-semibold" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}{common.saveChanges}
            </Button>
          </fieldset>
        </form>
        {profile.googleEnabled && (
          <div className="mt-4 space-y-2 border-t pt-4">
            {profile.connected ? <p className="text-sm font-medium text-primary">{auth.googleConnected}</p> : (
              <form action={connectGoogleAction}>
                <GoogleButton label={auth.connectGoogle} />
              </form>
            )}
            {profile.linkError && <p role="alert" className="text-sm text-destructive">{auth.linkError}</p>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ChangePasswordCard({ email }: { email: string }) {
  const { settings, common, auth } = useDict();
  const t = settings.password;
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function close() {
    setOpen(false);
    setVisible(false);
    setError("");
  }

  return (
    <Dialog open={open} onOpenChange={value => { if (!value && !pending) close(); }}>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border bg-popover/95 p-3 text-start font-semibold sm:p-4 shadow-sm transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring">
        <LockKeyhole className="size-11 shrink-0 rounded-xl bg-primary/10 p-3 text-primary" />
        {t.save}
        <ChevronRight className="ms-auto size-5 shrink-0 text-muted-foreground rtl:rotate-180" />
      </button>
      <DialogContent className="max-h-[92dvh] gap-3 overflow-y-auto rounded-3xl p-5 sm:max-w-sm sm:p-6">
        <DialogTitle className="pe-7 text-xl font-bold">{t.save}</DialogTitle>
        <DialogDescription>{t.hint}</DialogDescription>
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setError("");
          startTransition(async () => {
            const result = await changePassword({}, data).catch(() => ({ ok: false, error: common.couldNotUpdate }));
            if (!result.ok) return setError(result.error ?? common.couldNotUpdate);
            toast.success(settings.toast.passwordChanged);
            close();
          });
        }}>
          <input type="hidden" name="username" autoComplete="username" value={email} />
          {[
            { id: "pw-current", name: "currentPassword", label: t.current },
            { id: "pw-new", name: "newPassword", label: t.new },
            { id: "pw-confirm", name: "confirmPassword", label: t.confirm },
          ].map(({ id, name, label }) => (
            <div key={id} className="space-y-2">
              <Label htmlFor={id}>{label}</Label>
              <Input id={id} name={name} type={visible ? "text" : "password"} required
                className="h-11 rounded-xl bg-background/65" disabled={pending}
                autoComplete={id === "pw-current" ? "current-password" : "new-password"}
                minLength={id === "pw-current" ? undefined : 6} />
            </div>
          ))}
          <button type="button" className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-primary"
            onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            {visible ? auth.hidePassword : auth.showPassword}
          </button>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={pending} className="h-11 w-full rounded-full font-semibold">
            {pending && <Loader2 className="animate-spin" />}{t.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MembersCard({
  isOwner,
  members,
  invites,
}: {
  isOwner: boolean;
  members: MemberView[];
  invites: InviteView[];
}) {
  const [inviteState, inviteAction] = useActionState<ActionState, FormData>(
    inviteMember,
    {}
  );
  const [, startTransition] = useTransition();
  const dict = useDict();
  const t = dict.settings;

  useEffect(() => {
    if (inviteState.message) toast.success(inviteState.message);
    else if (inviteState.error) toast.error(inviteState.error);
  }, [inviteState]);

  function changeRole(id: string, role: "OWNER" | "MEMBER" | "VIEWER") {
    startTransition(async () => {
      const res = await updateMemberRole(id, role);
      if (res.ok) toast.success(t.toast.roleUpdated);
      else toast.error(res.error ?? dict.common.couldNotUpdate);
    });
  }
  function remove(id: string) {
    startTransition(async () => {
      const res = await removeMember(id);
      if (res.ok) toast.success(t.toast.memberRemoved);
      else toast.error(res.error ?? dict.common.couldNotRemove);
    });
  }
  function cancel(id: string) {
    startTransition(async () => {
      const res = await cancelInvite(id);
      if (res.ok) toast.success(t.toast.inviteCancelled);
      else toast.error(res.error ?? dict.common.couldNotCancel);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Users className="size-5 text-primary" />{t.members}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="divide-y">
          {members.map((m) => (
            <div key={m.membershipId} className="flex flex-wrap items-center gap-3 py-3 first:pt-0">
              <ProfileAvatar photo={m.photo} name={m.name} className="size-10" />
              <div className="min-w-28 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.name}
                  {m.isSelf && (
                    <span className="ms-2 text-xs text-muted-foreground">{t.you}</span>
                  )}
                </p>
                <p className="truncate text-xs text-muted-foreground">{m.email}</p>
              </div>
              {isOwner ? (
                <div className="ms-auto flex items-center gap-2">
                  <Select
                    value={m.role}
                    onValueChange={(v) =>
                      changeRole(m.membershipId, v as "OWNER" | "MEMBER" | "VIEWER")
                    }
                    items={ROLE_VALUES.map((r) => ({ value: r, label: t.roles[r] }))}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_VALUES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {t.roles[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!m.isSelf && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t.removeMember}
                      onClick={() => remove(m.membershipId)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              ) : (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {t.roles[m.role]}
                </span>
              )}
            </div>
          ))}
        </div>

        {invites.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t.pendingInvites}
            </p>
            {invites.map((i) => (
              <div
                key={i.id}
                className="flex items-center gap-3 rounded-lg border border-dashed px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{i.email}</p>
                  <p className="text-xs text-muted-foreground">
                    {fmt(t.awaitingSignup, {
                      role: t.roles[i.role as keyof typeof t.roles] ?? i.role,
                    })}
                  </p>
                </div>
                {isOwner && (
                  <Button variant="ghost" size="sm" onClick={() => cancel(i.id)}>
                    {dict.common.cancel}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {isOwner && (
          <form action={inviteAction} className="space-y-3 border-t pt-4">
            <p className="text-sm font-medium">{t.inviteByEmail}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                name="email"
                type="email"
                placeholder={t.invitePlaceholder}
                required
                className="flex-1"
              />
              <RoleSelect />
              <InviteButton />
            </div>
            <p className="text-xs text-muted-foreground">{t.inviteHint}</p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function RoleSelect() {
  const [role, setRole] = useState("MEMBER");
  const roles = useDict().settings.roles;
  return (
    <>
      <input type="hidden" name="role" value={role} />
      <Select
        value={role}
        onValueChange={(v) => setRole(v as string)}
        items={ROLE_VALUES.map((r) => ({ value: r, label: roles[r] }))}
      >
        <SelectTrigger className="w-full sm:w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ROLE_VALUES.map((r) => (
            <SelectItem key={r} value={r}>
              {roles[r]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}

function InviteButton() {
  const { pending } = useFormStatus();
  const t = useDict().settings;
  return (
    <Button className="h-11 w-full rounded-full px-6 font-semibold sm:w-auto" type="submit" disabled={pending}>
      {pending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
      {t.invite}
    </Button>
  );
}
