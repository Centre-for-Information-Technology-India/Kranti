import {
  AppwriteRequestError,
  createDatabaseTransaction,
  finishDatabaseTransaction,
  stageDatabaseOperations,
} from "@/lib/appwrite";

export type TransactionOperation = {
  action: "create" | "update" | "delete";
  databaseId: string;
  collectionId: string;
  documentId: string;
  data?: Record<string, unknown>;
};

/**
 * Saves several writes together or not at all, so a change can never lose its audit record.
 * If staging fails the transaction is rolled back. If the commit itself fails the error is
 * thrown and the caller must treat the result as unconfirmed.
 */
export async function commitTransaction(operations: TransactionOperation[]): Promise<void> {
  let transactionId: string | null = null;
  let commitStarted = false;
  try {
    const transaction = await createDatabaseTransaction();
    transactionId = transaction.$id;
    await stageDatabaseOperations(transactionId, operations);
    // From here the outcome is unknown. A failed or timed-out commit may still have been applied,
    // so it is not rolled back and the caller must report the result as unconfirmed.
    commitStarted = true;
    await finishDatabaseTransaction(transactionId, true);
  } catch (error) {
    if (transactionId && !commitStarted) {
      try {
        await finishDatabaseTransaction(transactionId, false);
      } catch {
        console.warn("Uncommitted transaction rollback failed");
      }
    }
    throw error;
  }
}

/** A log-safe description of an Appwrite error. Never includes the message or any record data. */
export function describeAppwriteError(error: unknown): string {
  return error instanceof AppwriteRequestError ? `Appwrite status ${error.status}` : "Unexpected error";
}
