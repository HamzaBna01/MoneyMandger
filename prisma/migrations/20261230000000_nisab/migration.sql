CREATE TABLE "NisabTracker" (
    "membershipId" TEXT PRIMARY KEY REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "settings" JSONB NOT NULL,
    "reachedOn" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "NisabQuote" (
    "day" TEXT PRIMARY KEY,
    "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gold" INTEGER,
    "silver" INTEGER,
    "asOf" TIMESTAMP(3)
);
