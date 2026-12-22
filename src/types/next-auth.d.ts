import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      authVersion: number;
      householdId: string;
      role: string;
    } & DefaultSession["user"];
  }

  interface User {
    authVersion?: number;
    householdId?: string | null;
    role?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    authVersion?: number;
    id: string;
    householdId: string;
    role: string;
  }
}
