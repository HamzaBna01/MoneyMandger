CREATE INDEX "Transaction_accountId_date_createdAt_id_idx"
    ON "Transaction" ("accountId", "date", "createdAt", "id");

CREATE INDEX "RecurringRule_householdId_nextRun_idx"
    ON "RecurringRule" ("householdId", "nextRun");
