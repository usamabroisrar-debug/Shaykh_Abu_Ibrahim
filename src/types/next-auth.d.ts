import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role: string;
      profileComplete: boolean;
      dashboardPath: string;
    };
  }

  interface User {
    role: string;
    profileComplete: boolean;
    otpVerifiedAt?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
    profileComplete?: boolean;
    otpVerifiedAt?: number;
  }
}
