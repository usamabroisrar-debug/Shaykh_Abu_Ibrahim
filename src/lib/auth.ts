import { compare } from "bcrypt";
import { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { loginSchema } from "@/schemas/auth.schema";
import { checkRateLimit, logSecurityEvent } from "@/lib/security";
import { getUserByEmail } from "@/services/auth/auth.service";

export function getDashboardPath(role?: string | null) {
  switch (role) {
    case "SUPER_ADMIN":
    case "ADMIN":
    case "EDITOR":
      return "/admin";
    case "TEACHER":
      return "/teacher";
    case "PARENT":
    case "STUDENT":
    default:
      return "/student";
  }
}

function isProfileComplete(user: {
  role: string;
  name: string | null;
  studentProfile?: { guardianName: string | null; timezone: string | null } | null;
  teacherProfile?: { bio: string | null } | null;
}) {
  if (!user.name) {
    return false;
  }

  if (user.role === "TEACHER") {
    return Boolean(user.teacherProfile?.bio);
  }

  if (user.role === "STUDENT" || user.role === "PARENT") {
    return Boolean(user.studentProfile?.guardianName && user.studentProfile?.timezone);
  }

  return true;
}

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  useSecureCookies: process.env.NODE_ENV === "production",
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Email and Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const parsed = loginSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.trim().toLowerCase();
        const password = parsed.data.password;

        const forwarded = req?.headers?.["x-forwarded-for"];
        const ip =
          typeof forwarded === "string"
            ? forwarded.split(",")[0].trim()
            : "unknown";
        const rateCheck = checkRateLimit(`login:${ip}:${email}`, 10, 15 * 60 * 1000);

        if (!rateCheck.allowed) {
          logSecurityEvent({
            action: "auth.login",
            outcome: "DENIED",
            ip,
            detail: "rate_limited",
          });
          return null;
        }

        const user = await getUserByEmail(email).catch(() => null);

        if (!user?.password) {
          logSecurityEvent({
            action: "auth.login",
            outcome: "DENIED",
            ip,
            detail: "invalid_credentials",
          });
          return null;
        }

        const passwordMatches = await compare(password, user.password);

        if (!passwordMatches) {
          logSecurityEvent({
            action: "auth.login",
            outcome: "DENIED",
            actorId: user.id,
            actorRole: user.role,
            ip,
            detail: "invalid_password",
          });
          return null;
        }

        logSecurityEvent({
          action: "auth.login",
          outcome: "SUCCESS",
          actorId: user.id,
          actorRole: user.role,
          ip,
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          profileComplete: isProfileComplete(user),
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.email = user.email;
        token.name = user.name;
        token.role = user.role;
        token.profileComplete = user.profileComplete;
        token.invalidated = false;
      }

      if (token.email) {
        try {
          const dbUser = await getUserByEmail(String(token.email));

          if (!dbUser) {
            token.invalidated = true;
            delete token.sub;
            delete token.role;
            return token;
          }

          const latestReset = dbUser.passwordResetTokens?.[0]?.usedAt;
          const tokenIssuedAtMs =
            typeof token.iat === "number" ? token.iat * 1000 : 0;

          if (latestReset && tokenIssuedAtMs && latestReset.getTime() > tokenIssuedAtMs) {
            token.invalidated = true;
            delete token.sub;
            delete token.role;
            return token;
          }

          token.sub = dbUser.id;
          token.name = dbUser.name;
          token.role = dbUser.role;
          token.profileComplete = isProfileComplete(dbUser);
          token.invalidated = false;
        } catch {
          // Transient DB outage: preserve already-verified token unless previously invalidated.
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token.invalidated || !token.sub || typeof token.role !== "string") {
        return {
          ...session,
          user: undefined as unknown as typeof session.user,
          expires: new Date(0).toISOString(),
        };
      }

      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.role = token.role;
        session.user.profileComplete = Boolean(token.profileComplete);
        session.user.dashboardPath = getDashboardPath(session.user.role);
      }

      return session;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/") && !url.startsWith("//")) {
        return `${baseUrl}${url}`;
      }

      try {
        const target = new URL(url);
        const base = new URL(baseUrl);
        if (target.origin === base.origin) {
          return target.toString();
        }
      } catch {
        // Invalid URL falls back to baseUrl.
      }

      return baseUrl;
    },
  },
};

export function auth() {
  return getServerSession(authOptions);
}
