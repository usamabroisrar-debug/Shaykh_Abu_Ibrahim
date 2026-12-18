import crypto from "node:crypto";
import { hash } from "bcrypt";
import { prisma } from "@/lib/prisma";

function getNormalizedEnvValue(value: string | undefined) {
  const resolved = (value || "").trim();
  return resolved.replace(/^['"]|['"]$/g, "").trim();
}

export function hashResetToken(rawToken: string) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: {
      email: email.toLowerCase(),
    },
    include: {
      studentProfile: true,
      teacherProfile: true,
      passwordResetTokens: {
        where: {
          usedAt: { not: null },
        },
        orderBy: {
          usedAt: "desc",
        },
        take: 1,
        select: {
          usedAt: true,
        },
      },
    },
  });
}

export async function ensureSuperAdminUser() {
  const email = getNormalizedEnvValue(process.env.SUPER_ADMIN_EMAIL).toLowerCase();
  const password = getNormalizedEnvValue(process.env.SUPER_ADMIN_PASSWORD);
  const name = getNormalizedEnvValue(process.env.SUPER_ADMIN_NAME) || "Super Admin";

  if (!email || !password) {
    throw new Error("SUPER_ADMIN_ENV_NOT_CONFIGURED");
  }

  const hashedPassword = await hash(password, 12);

  return prisma.user.upsert({
    where: { email },
    update: {
      name,
      password: hashedPassword,
      role: "SUPER_ADMIN",
    },
    create: {
      name,
      email,
      password: hashedPassword,
      role: "SUPER_ADMIN",
    },
    include: {
      studentProfile: true,
      teacherProfile: true,
    },
  });
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  role: "STUDENT" | "TEACHER";
  phone?: string;
  guardianName?: string;
  guardianPhone?: string;
  timezone?: string;
}) {
  if (input.role !== "STUDENT" && input.role !== "TEACHER") {
    throw new Error("FORBIDDEN_ROLE");
  }

  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error("USER_ALREADY_EXISTS");
  }

  const password = await hash(input.password, 12);

  if (input.role === "TEACHER") {
    return prisma.user.create({
      data: {
        name,
        email,
        password,
        role: "TEACHER",
        phone: input.phone?.trim() || null,
        teacherProfile: {
          create: {
            localeContent: {
              approvalStatus: "PENDING",
              appliedAt: new Date().toISOString(),
            },
          },
        },
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });
  }

  return prisma.user.create({
    data: {
      name,
      email,
      password,
      role: "STUDENT",
      phone: input.phone?.trim() || null,
      studentProfile: {
        create: {
          phone: input.phone?.trim() || null,
          guardianName: input.guardianName?.trim() || null,
          guardianPhone: input.guardianPhone?.trim() || null,
          timezone: input.timezone?.trim() || "Asia/Karachi",
        },
      },
    },
    select: {
      id: true,
      email: true,
      role: true,
    },
  });
}

export async function createPasswordResetToken(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    return null;
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30);

  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: tokenHash,
        expiresAt,
      },
    }),
  ]);

  return {
    rawToken,
    email: user.email,
    name: user.name,
  };
}

export async function resetUserPassword(rawToken: string, password: string) {
  const tokenHash = hashResetToken(rawToken.trim());
  const now = new Date();
  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { token: tokenHash },
  });

  if (
    !resetToken ||
    resetToken.usedAt ||
    resetToken.expiresAt.getTime() <= now.getTime()
  ) {
    throw new Error("INVALID_RESET_TOKEN");
  }

  const hashedPassword = await hash(password, 12);

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: {
        id: resetToken.id,
        usedAt: null,
        expiresAt: {
          gt: now,
        },
      },
      data: {
        usedAt: now,
      },
    });

    if (claimed.count !== 1) {
      throw new Error("INVALID_RESET_TOKEN");
    }

    await tx.user.update({
      where: { id: resetToken.userId },
      data: { password: hashedPassword },
    });
  });
}
