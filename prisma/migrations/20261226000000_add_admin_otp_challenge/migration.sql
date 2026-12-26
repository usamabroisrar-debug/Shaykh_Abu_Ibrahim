CREATE TABLE IF NOT EXISTS "AdminOtpChallenge" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "otpHash" TEXT NOT NULL,
  "pendingTokenHash" TEXT NOT NULL,
  "exchangeTokenHash" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "failedAttempts" INTEGER NOT NULL DEFAULT 0,
  "resendCount" INTEGER NOT NULL DEFAULT 0,
  "lastResentAt" TIMESTAMP(3),
  "verifiedAt" TIMESTAMP(3),
  "consumedAt" TIMESTAMP(3),
  "invalidatedAt" TIMESTAMP(3),
  "ipHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminOtpChallenge_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AdminOtpChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AdminOtpChallenge_pendingTokenHash_key" ON "AdminOtpChallenge"("pendingTokenHash");
CREATE UNIQUE INDEX IF NOT EXISTS "AdminOtpChallenge_exchangeTokenHash_key" ON "AdminOtpChallenge"("exchangeTokenHash");
CREATE INDEX IF NOT EXISTS "AdminOtpChallenge_userId_createdAt_idx" ON "AdminOtpChallenge"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "AdminOtpChallenge_expiresAt_idx" ON "AdminOtpChallenge"("expiresAt");
