import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id?: string;
      role?: string;
      /** Slug of the Person linked to this account, if any. */
      personSlug?: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
    /** User.sessionVersion when this token was issued. */
    sv?: number;
    personSlug?: string;
  }
}
