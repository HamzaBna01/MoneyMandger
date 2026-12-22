import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { cookies } from "next/headers";
import { getLocale } from "./i18n/server";
import { isLocale, LOCALE_COOKIE } from "./i18n/config";
import { googleEnabled, googleUser, sessionUser } from "./auth-users";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { prisma } from "./prisma";
import { loginSchema } from "./validations";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ account, profile, user }): Promise<boolean | string> {
      if (account?.provider !== "google") return account?.provider === "credentials";
      if (!profile || !googleEnabled) return false;
      const jar = await cookies();
      const linking = jar.get("barakah-link-google")?.value;
      const current = linking ? (await auth())?.user : undefined;
      if (linking) {
        jar.delete("barakah-link-google");
        if (!current || current.id !== linking) return "/login?error=Google";
      }

      const local = await googleUser(profile, account.providerAccountId, await getLocale(), current);
      if (!local) return linking ? "/settings?google=error" : "/login?error=Google";
      if (local === "link-required") return "/login?error=LinkGoogle";

      // With JWT sessions Auth.js passes this same object to jwt and the audit event.
      Object.assign(user, sessionUser(local));
      if (isLocale(local.locale)) {
        jar.set(LOCALE_COOKIE, local.locale, { path: "/", maxAge: 31536000, sameSite: "lax" });
      }
      return true;
    },
  },
  providers: [
    ...(googleEnabled ? [Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      checks: ["pkce", "state"],
      authorization: { params: { prompt: "select_account" } },
    })] : []),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({
          where: { email },
          include: { memberships: { take: 1 } },
        });
        if (!user) return null;

        if (!user.passwordHash) return null;

        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) return null;

        return sessionUser(user);
      },
    }),
  ],
  // Audit trail: record every successful sign-in and sign-out. These run in the
  // node runtime (this file), so prisma is available here — unlike auth.config.
  events: {
    async signIn({ user }) {
      if (user?.id && user.email) {
        await prisma.authEvent.create({
          data: { userId: user.id, email: user.email, type: "LOGIN" },
        });
      }
    },
    async signOut(message) {
      const token = "token" in message ? message.token : undefined;
      const id = token?.id;
      if (typeof id !== "string") return;

      // The JWT normally carries the email; fall back to a lookup if it doesn't.
      const email =
        typeof token?.email === "string"
          ? token.email
          : (
              await prisma.user.findUnique({
                where: { id },
                select: { email: true },
              })
            )?.email;
      if (!email) return;

      await prisma.authEvent.create({
        data: { userId: id, email, type: "LOGOUT" },
      });
    },
  },
});
