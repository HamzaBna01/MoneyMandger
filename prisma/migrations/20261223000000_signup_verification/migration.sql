CREATE TABLE "SignupCode" (
    "id" TEXT NOT NULL,
    "emailKey" TEXT NOT NULL,
    "sourceKey" TEXT,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    CONSTRAINT "SignupCode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SignupCode_emailKey_createdAt_idx" ON "SignupCode"("emailKey", "createdAt");
CREATE INDEX "SignupCode_sourceKey_createdAt_idx" ON "SignupCode"("sourceKey", "createdAt");
CREATE INDEX "SignupCode_createdAt_idx" ON "SignupCode"("createdAt");
