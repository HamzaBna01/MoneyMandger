-- CreateTable
CREATE TABLE "PushDevice" (
    "id" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "authVersion" INTEGER NOT NULL,
    "endpointHash" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "reminderDays" INTEGER NOT NULL,

    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushDelivery" (
    "deviceId" TEXT NOT NULL,
    "creditId" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "batchId" TEXT NOT NULL,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),

    CONSTRAINT "PushDelivery_pkey" PRIMARY KEY ("deviceId","creditId","dueDate")
);

-- CreateIndex
CREATE UNIQUE INDEX "PushDevice_endpointHash_key" ON "PushDevice"("endpointHash");

-- CreateIndex
CREATE INDEX "PushDevice_membershipId_idx" ON "PushDevice"("membershipId");

-- CreateIndex
CREATE INDEX "PushDelivery_creditId_idx" ON "PushDelivery"("creditId");

-- CreateIndex
CREATE INDEX "PushDelivery_batchId_idx" ON "PushDelivery"("batchId");

-- CreateIndex
CREATE INDEX "Credit_householdId_dueDate_idx" ON "Credit"("householdId", "dueDate");

-- AddForeignKey
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushDelivery" ADD CONSTRAINT "PushDelivery_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "PushDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushDelivery" ADD CONSTRAINT "PushDelivery_creditId_fkey" FOREIGN KEY ("creditId") REFERENCES "Credit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
