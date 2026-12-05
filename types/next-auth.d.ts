import type { DefaultSession } from "next-auth";

// Campos propios que guardamos en la sesión (ver callbacks en lib/auth.ts).
declare module "next-auth" {
  interface User {
    role: string;
  }

  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: string;
  }
}
