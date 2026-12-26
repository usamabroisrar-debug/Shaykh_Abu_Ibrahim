import { compare } from "bcrypt";
import { getServerSession, type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { loginSchema } from "@/schemas/auth.schema";
import {
  consumeAdminOtpExchangeToken,
  requiresAdminOtp,
} from "@/lib/admin-otp";
import {
  checkAdminOtpRateLimit,
  checkRateLimit,
  getClientIp,
  hashClientIdentifier,
  logSecurityEvent,
} from "@/lib/security";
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
  useSecureCookies: process.env.NEXTAUTH_URL
    ? process.env.NEXTAUTH_URL.startsWith("https://")
    : process.env.NODE_ENV === "production",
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
        otpExchangeToken: { label: "OTP Token", type: "text" },
      },
      async authorize(credentials, req) {
        const rawExchange =
          typeof credentials?.otpExchangeToken === "string"
            ? credentials.otpExchangeToken.trim()
            : "";
        const rawEmail =
          typeof credentials?.email === "string"
            ? credentials.email.trim().toLowerCase()
            : "";

        if (rawExchange && rawEmail) {
          const clientHash = hashClientIdentifier(getClientIp(req?.headers));
          const rateCheck = await checkAdminOtpRateLimit({
            scope: "exchange",
            ipHash: clientHash,
            accountKey: hashClientIdentifier(rawEmail),
            limit: 10,
            windowMs: 15 * 60 * 1000,
          });
          if (!rateCheck.allowed) {
            logSecurityEvent({
              action: "admin.otp_session",
              outcome: "DENIED",
              detail: "rate_limited",
            });
            return null;
          }

          const verifiedAdmin = await consumeAdminOtpExchangeToken({
            email: rawEmail,
            exchangeToken: rawExchange,
          });

          if (!verifiedAdmin) {
            logSecurityEvent({
              action: "admin.otp_session",
              outcome: "DENIED",
              detail: "invalid_or_consumed_exchange_token",
            });
            return null;
          }

          logSecurityEvent({
            action: "admin.otp_session",
            outcome: "SUCCESS",
            actorId: verifiedAdmin.id,
            actorRole: verifiedAdmin.role,
          });

          return {
            id: verifiedAdmin.id,
            email: verifiedAdmin.email,
            name: verifiedAdmin.name,
            role: verifiedAdmin.role,
            profileComplete: isProfileComplete(verifiedAdmin),
            otpVerifiedAt: Date.now(),
          };
        }

        const parsed = loginSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.trim().toLowerCase();
        const password = parsed.data.password;

        const clientHash = hashClientIdentifier(getClientIp(req?.headers));
        const rateCheck = await checkRateLimit(`login:${clientHash}:${email}`, 10, 15 * 60 * 1000);

        if (!rateCheck.allowed) {
          logSecurityEvent({
            action: "auth.login",
            outcome: "DENIED",
            detail: "rate_limited",
          });
          return null;
        }

        const user = await getUserByEmail(email).catch(() => null);

        if (!user?.password) {
          logSecurityEvent({
            action: "auth.login",
            outcome: "DENIED",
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
            detail: "invalid_password",
          });
          return null;
        }

        if (requiresAdminOtp(user.role)) {
          logSecurityEvent({
            action: "auth.login",
            outcome: "DENIED",
            actorId: user.id,
            actorRole: user.role,
            detail: "admin_otp_required",
          });
          throw new Error("ADMIN_OTP_REQUIRED");
        }

        logSecurityEvent({
          action: "auth.login",
          outcome: "SUCCESS",
          actorId: user.id,
          actorRole: user.role,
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
        token.otpVerifiedAt = user.otpVerifiedAt;
        token.invalidated = false;
      }

      if (requiresAdminOtp(String(token.role || "")) && typeof token.otpVerifiedAt !== "number") {
        token.invalidated = true;
        delete token.sub;
        delete token.role;
        return token;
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

          if (requiresAdminOtp(dbUser.role) && typeof token.otpVerifiedAt !== "number") {
            token.invalidated = true;
            delete token.sub;
            delete token.role;
            return token;
          }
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
  events: {
    async signOut({ token }) {
      if (token?.role && requiresAdminOtp(String(token.role))) {
        logSecurityEvent({
          action: "admin.logout",
          outcome: "SUCCESS",
          actorId: typeof token.sub === "string" ? token.sub : undefined,
          actorRole: String(token.role),
        });
      }
    },
  },
};

export function auth() {
  return getServerSession(authOptions);
}
