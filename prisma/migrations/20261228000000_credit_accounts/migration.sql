-- Existing credits and repayments have never affected an account balance.
ALTER TABLE "Credit" ADD COLUMN "accountId" TEXT;
ALTER TABLE "CreditPayment" ADD COLUMN "accountId" TEXT;

CREATE INDEX "Credit_accountId_idx" ON "Credit"("accountId");
CREATE INDEX "CreditPayment_accountId_idx" ON "CreditPayment"("accountId");

ALTER TABLE "Credit" ADD CONSTRAINT "Credit_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CreditPayment" ADD CONSTRAINT "CreditPayment_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
