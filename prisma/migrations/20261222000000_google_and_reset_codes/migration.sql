ALTER TABLE "User"
  ADD COLUMN "googleSub" TEXT,
  ADD COLUMN "authVersion" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");

ALTER TABLE "PasswordResetToken" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
