"use server";

import { historyCursor, historyFilters, transactionBatch } from "./history";

export async function loadMoreTransactions(filters: unknown, cursor: unknown) {
  const { groups, nextCursor } = await transactionBatch(historyFilters.parse(filters), historyCursor.parse(cursor));
  return { groups, nextCursor };
}
